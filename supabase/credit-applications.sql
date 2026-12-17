-- =============================================================================
-- Elevate Auto Sales: secure credit applications (the Financing page)
--
-- Run this once in Supabase, after setup.sql: SQL Editor > New query > paste
-- this whole file > Run. It's safe to run again.
--
-- How it stays private:
--   * Each application is encrypted in the shopper's browser with the
--     dealership's public key before it's sent (js/credit-crypto.js). This
--     database only ever holds the locked copy. Nobody with database access,
--     including the developer, can read one without the dealership's
--     passphrase, which is never stored anywhere.
--   * Shoppers can't read anything here. They can only get the public key
--     (it can lock applications, not open them) and submit an application.
--   * Only logins in the admins table (setup.sql, step 4) can list, open,
--     and delete applications, or set up the key on the manager page.
-- =============================================================================

-- 1. The dealership's key -------------------------------------------------------
-- The public key locks new applications. The private key that opens them is
-- stored locked with the passphrase (it's useless without it). Older keys stay,
-- turned off, so applications they locked can still be opened.
create table if not exists public.credit_app_keys (
  id uuid primary key default gen_random_uuid(),
  public_key text not null check (char_length(public_key) between 300 and 2000),
  private_key_wrapped text not null check (char_length(private_key_wrapped) between 1000 and 8000),
  private_key_iv text not null check (char_length(private_key_iv) between 12 and 64),
  kdf_salt text not null check (char_length(kdf_salt) between 16 and 64),
  kdf_iterations int not null check (kdf_iterations between 100000 and 10000000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);
-- At most one key is in use at a time.
create unique index if not exists credit_app_keys_one_active on public.credit_app_keys (active) where active;

alter table public.credit_app_keys enable row level security;
revoke all on public.credit_app_keys from anon, authenticated;
grant select on public.credit_app_keys to authenticated;

drop policy if exists "Admins read keys" on public.credit_app_keys;
create policy "Admins read keys" on public.credit_app_keys
  for select to authenticated
  using (public.is_admin());

-- 2. The applications (locked) ----------------------------------------------------
create table if not exists public.credit_applications (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique check (ref ~ '^EA-[A-Z0-9]{6}$'),
  key_id uuid not null references public.credit_app_keys (id) on delete restrict,
  enc_version smallint not null default 1,
  wrapped_key text not null check (char_length(wrapped_key) between 300 and 1200),
  iv text not null check (char_length(iv) between 12 and 64),
  ciphertext text not null check (char_length(ciphertext) between 40 and 200000),
  lang text not null default 'en' check (lang in ('en', 'es')),
  status text not null default 'new' check (status in ('new', 'opened')),
  created_at timestamptz not null default now(),
  opened_at timestamptz
);
create index if not exists credit_applications_created_at on public.credit_applications (created_at desc);

alter table public.credit_applications enable row level security;
revoke all on public.credit_applications from anon, authenticated;
grant select, delete on public.credit_applications to authenticated;
grant update (status, opened_at) on public.credit_applications to authenticated;

drop policy if exists "Admins read applications" on public.credit_applications;
create policy "Admins read applications" on public.credit_applications
  for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins mark applications opened" on public.credit_applications;
create policy "Admins mark applications opened" on public.credit_applications
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins delete applications" on public.credit_applications;
create policy "Admins delete applications" on public.credit_applications
  for delete to authenticated
  using (public.is_admin());

-- 3. What the Financing page can do ------------------------------------------------
-- The public half of the key in use (safe to share: it locks, it can't open).
create or replace function public.credit_app_public_key()
returns table (id uuid, public_key text)
language sql
stable
security definer
set search_path = public
as $$
  select k.id, k.public_key
  from public.credit_app_keys k
  where k.active
  order by k.created_at desc
  limit 1;
$$;
revoke all on function public.credit_app_public_key() from public, anon, authenticated;
grant execute on function public.credit_app_public_key() to anon, authenticated;

-- Save one locked application; returns its reference code, like EA-7K3M9Q.
create or replace function public.submit_credit_application(
  p_key_id uuid,
  p_wrapped_key text,
  p_iv text,
  p_ciphertext text,
  p_lang text default 'en'
)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_ref text;
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O or 1/I mix-ups on the phone
begin
  if not exists (select 1 from public.credit_app_keys where id = p_key_id and active) then
    raise exception 'old or unknown key: reload the page and try again' using errcode = 'P0001';
  end if;
  -- Flood guard: a dealership gets a handful a day, so a burst this big is a bot.
  if (select count(*) from public.credit_applications where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'too many applications right now: try again in a few minutes' using errcode = 'P0001';
  end if;
  loop
    v_ref := 'EA-';
    for i in 1..6 loop
      v_ref := v_ref || substr(v_chars, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from public.credit_applications where ref = v_ref);
  end loop;
  insert into public.credit_applications (ref, key_id, wrapped_key, iv, ciphertext, lang)
  values (v_ref, p_key_id, p_wrapped_key, p_iv, p_ciphertext, case when p_lang = 'es' then 'es' else 'en' end);
  return v_ref;
end;
$$;
revoke all on function public.submit_credit_application(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_credit_application(uuid, text, text, text, text) to anon, authenticated;

-- 4. What the manager page can do ---------------------------------------------------
-- Turn on applications, or start over with a new passphrase (the old key is
-- turned off but kept, so its applications still open with the old passphrase).
create or replace function public.set_credit_app_key(
  p_public_key text,
  p_private_key_wrapped text,
  p_private_key_iv text,
  p_kdf_salt text,
  p_kdf_iterations int
)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'only managers can set up applications' using errcode = '42501';
  end if;
  update public.credit_app_keys set active = false where active;
  insert into public.credit_app_keys (public_key, private_key_wrapped, private_key_iv, kdf_salt, kdf_iterations, created_by)
  values (p_public_key, p_private_key_wrapped, p_private_key_iv, p_kdf_salt, p_kdf_iterations, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.set_credit_app_key(text, text, text, text, int) from public, anon, authenticated;
grant execute on function public.set_credit_app_key(text, text, text, text, int) to authenticated;

-- Change the passphrase: the same key, locked again with the new passphrase.
create or replace function public.rewrap_credit_app_key(
  p_id uuid,
  p_private_key_wrapped text,
  p_private_key_iv text,
  p_kdf_salt text,
  p_kdf_iterations int
)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'only managers can change the passphrase' using errcode = '42501';
  end if;
  update public.credit_app_keys
  set private_key_wrapped = p_private_key_wrapped,
      private_key_iv = p_private_key_iv,
      kdf_salt = p_kdf_salt,
      kdf_iterations = p_kdf_iterations
  where id = p_id;
  if not found then
    raise exception 'key not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.rewrap_credit_app_key(uuid, text, text, text, int) from public, anon, authenticated;
grant execute on function public.rewrap_credit_app_key(uuid, text, text, text, int) to authenticated;
