# Elevate Auto Sales website

The dealership's website. It's plain HTML, CSS, and JavaScript: no framework,
no dependencies, no build step required to run it. Cars are added, edited, and
removed on the manager page (`/manager/`) and stored in Supabase; see
"Manager page" below.

## Run it

- **Quickest:** open `dist/elevate-auto-sales.html` in a browser. It's a
  single self-contained file (fonts load from Google Fonts when online).
- **While editing:** from this folder run `python3 -m http.server 8000` and open
  http://localhost:8000. A server is needed because browsers block
  `fetch('data/inventory.json')` from `file://` pages.
- **Rebuild the single file** after edits: `python3 build.py`. Its forms send
  real emails once it's online. `python3 build.py --preview` makes
  `dist/elevate-auto-sales-preview.html`, a copy whose forms never send, for
  sharing a look at the site (the chat preview link uses this one).

## Where things live

| File | What it does |
| --- | --- |
| `js/config.js` | Name, phone, email, address, hours, tagline, and where form emails go. Edit dealership details here only. |
| `js/inventory-source.js` | The only file that knows where vehicles come from. Swap the data source here. |
| `data/inventory.json` | Fallback car list (empty), used only until the manager database is connected. |
| `manager/` | The manager page: sign in, add and edit cars, upload photos, mark cars sold. |
| `supabase/setup.sql` | One-time database setup for the manager page (tables, rules, photo storage). |
| `supabase/credit-applications.sql` | One-time database setup for credit applications (run after `setup.sql`). |
| `js/credit-crypto.js` | Encrypts credit applications in the shopper's browser and opens them on the manager page. |
| `.github/workflows/keep-alive.yml` | Reads the car list every few days so the free database never pauses. |
| `js/app.js` | Pages (hash routes), filters, vehicle pages, forms, calculator, saved vehicles. |
| `js/brand.js` | The logo and the grey photo and map placeholders. |
| `js/i18n.js` | Every visible string in English and Spanish, plus translations for vehicle features. |
| `css/styles.css` | All styles, with light and dark themes. |
| `build.py` | Bundles everything into `dist/elevate-auto-sales.html`. |
| `terms-of-use/`, `privacy-policy/` | The Terms of Use (with the text message terms) and Privacy Policy, as plain pages that open without JavaScript. |
| `contact-us/` | Forwards `/contact-us/` to the contact form (`/#contact`), a clean address for the Twilio campaign. |

Routes: `#home`, `#inventory`, `#v-<stock number>`, `#financing`,
`#about`, `#contact`, `#saved`. (There's no trade-in page: the dealership
doesn't take trade-ins. Old `#trade-in` links land on the home page.)

## Header and search

On desktop, the black top bar (address, hours, language switch, phone) and the
header stay pinned together as visitors scroll. On phones the header stays
pinned and the bottom bar handles call, text, and directions. If you change the
header or top bar height, update `--sticky-h` in `css/styles.css` so the sticky
filters and price box sit below it.

The magnifying glass opens a search that matches year, make, model, trim, and
stock number in any order ("2017 honda", "ford truck"). It ignores accents and
punctuation, so "f150" finds an F-150 and "crv" finds a CR-V, and Spanish words
like "camioneta" or "troca" find trucks. Results update as you type; Enter shows
every match on the inventory page. Press "/" anywhere on desktop to open it.
Search words for body styles live in `BODY_WORDS` in `js/app.js`.

## English and Spanish

The **English | Español** switch sits in the top bar on desktop and as
**EN | ES** in the header on phones. The site picks the language in this order:
a `?lang=es` or `?lang=en` link, the visitor's last choice, then their browser
language. So a Spanish-language phone gets Spanish automatically.

- **Editing text:** every string lives in `js/i18n.js`, in an English block and a
  matching Spanish block. Change wording there, never in `app.js`.
- **New vehicle features:** features from the inventory feed show in English
  until their translation is added to the `feature` list in the Spanish block.
  Trims and colors stay as the feed provides them.
- **Spanish ads and posts:** link to `yourdomain.com/?lang=es` so visitors land in
  Spanish.
- **Leads** include `language: "es"` when sent from the Spanish site, so you know
  to reply in Spanish. Dropdown answers are sent in English so records stay
  consistent.
- The tagline "Drive Higher. Drive Better." stays in English as a brand line.

## Manager page

The dealership adds, edits, and removes cars at **/manager/** on the website
(for example `https://your-site/manager/`). It's built for a phone:

1. Sign in with email and password.
2. Tap **Add a car** and type the VIN. Year, make, model, trim, body style,
   drivetrain, engine, and fuel fill in from NHTSA's free VIN decoder.
3. Add the price, mileage, colors, and photos (camera or photo library), then
   tap **Save and publish**. The car is on the site right away.
4. **Mark sold** takes a car off the site and keeps it under "Sold" (it can go
   back on sale). **Delete**, inside Edit, removes the car and its photos for good.
5. **Credit applications**, the second tab, is where applications from the
   Financing page are read (see "Credit applications" below).

Photos are shrunk on the phone before uploading (1600px, plus a small copy for
lists), and the first photo is the main one. The stock number defaults to the
last 6 characters of the VIN and becomes the car's web address (`#v-...`).

Cars, photos, and logins live in [Supabase](https://supabase.com) on the free
plan. Until the setup below is done, the site reads `data/inventory.json`
(empty) and shows a "New cars arriving soon" message where cars would be.

### One-time setup (about 15 minutes)

1. Create a free account at supabase.com and a **new project** (name it
   anything; pick a region near Chicago, like East US). Save the database
   password somewhere safe; the website doesn't need it.
2. **SQL Editor > New query:** paste all of `supabase/setup.sql` and click
   **Run**. This creates the cars table, the photo storage, and the rules that
   let only managers make changes.
3. **Authentication > Sign In / Providers:** turn off **Allow new users to sign
   up**, so nobody can create their own login.
4. **Authentication > Users > Add user > Create new user:** enter Axel's email
   and a temporary password, and check **Auto Confirm User**. Then make him a
   manager by running this in the SQL editor with his email:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'his.email@example.com';
   ```
   Do the same for your own login if you want one.
5. **Authentication > URL Configuration:** set **Site URL** to the website's
   address and add `https://your-site/manager/` under **Redirect URLs**, so
   "Forgot your password?" emails lead back to the manager page.
6. **Project Settings > API Keys:** copy the **Project URL** and the
   **publishable** key into `supabaseUrl` and `supabaseKey` in `js/config.js`.
   Never put the secret key there.
7. Commit and push, open `/manager/`, sign in, and add a test car.

Then send Axel the address, his email, and the temporary password. He can pick
his own any time with "Forgot your password?". On his phone, **Add to Home
Screen** from the browser's share menu makes it one tap away.

### Good to know

- **Free plan pausing:** Supabase pauses free projects after about a week with
  little database activity, which takes the cars off the site until someone
  clicks **Resume** in the Supabase dashboard (it emails a warning first, and
  nothing is lost). Shoppers browsing count as activity, and
  `.github/workflows/keep-alive.yml` reads the car list every 3 days as a
  backup. GitHub turns off scheduled workflows in public repositories after 60
  days with no commits; it emails first, and one click on the **Actions** tab
  turns it back on. The $25/month paid plan never pauses and adds daily backups.
- **Space:** the free plan's 1 GB of photo storage holds roughly 2,000 photos.
  Deleting sold cars frees space.
- **If the database can't be reached,** the rest of the site keeps working and
  the inventory spots show the phone number instead of cars.
- **Security:** the publishable key in `js/config.js` is meant to be public.
  The rules in `supabase/setup.sql` let shoppers read cars that aren't sold and
  let only logins in the `admins` table add, change, or delete cars and photos.
- `js/config.js` and the keep-alive workflow assume this folder is the top
  level of the repository.
- **Switching systems later:** `js/inventory-source.js` is the only file that
  knows where cars come from. Point `load()` at another feed and map its fields
  in `normalize()`.

## Adding vehicle photos

Every listing shows grey "Photo coming soon" boxes until it has photos. Add
them on the manager page (see above). The first photo becomes the main image on
cards and the vehicle page, and up to 12 appear in the vehicle page gallery.
Landscape photos work best: stand back far enough to fit the whole car.

## Hero photo (placeholder until the video)

The hero currently shows a free Unsplash photo by Erik Mclean
(https://unsplash.com/photos/4N_iP-NmaQg), saved at `assets/hero-photo.jpg`
(resized to 2000px wide). The Unsplash License allows free commercial use, and
credit isn't required.

- **To swap it:** replace `assets/hero-photo.jpg` with another landscape photo
  about 2000px wide (200–400 KB). `build.py` embeds local photos in the
  single-file version automatically.
- **Cropping:** `heroImage.position` picks which part stays visible when the
  photo is cropped, for example `'right center'` to keep a car on the right.
- If the photo can't load, the grey placeholder shows instead. Once a hero
  video is added, the video takes over and the photo becomes its still frame.

## Adding a hero video

The home page opens with a full-width video behind the headline. Until a clip
is added it shows a dark grey placeholder.

1. **Prepare the clip:** 10 to 20 seconds that loops cleanly, landscape 16:9
   (1920×1080 or 1280×720), H.264 MP4 with no audio, ideally under 8 MB. Keep
   the important part of the shot near the center, since phones crop the sides,
   and favor darker footage so the white headline stays readable.
2. **Save it** as `assets/hero.mp4`, plus a still frame as
   `assets/hero-poster.jpg`. The still shows while the video loads and for
   visitors who have reduced motion or data saver turned on.
3. **Turn it on** in `js/config.js`:

   ```js
   heroVideo: {
     sources: [{ src: 'assets/hero.mp4', type: 'video/mp4' }],
     poster: 'assets/hero-poster.jpg',
   },
   ```

With ffmpeg, from a phone video (trims to 15 seconds, drops audio, compresses):

```
ffmpeg -i input.mov -t 15 -vf "scale=1920:-2" -an -c:v libx264 -crf 26 -preset slow -movflags +faststart assets/hero.mp4
ffmpeg -i assets/hero.mp4 -frames:v 1 -q:v 3 assets/hero-poster.jpg
```

The video plays muted on a loop, has a Pause button, pauses when scrolled out
of view, and doesn't autoplay for visitors with reduced motion or data saver
turned on. If the file can't be loaded, the placeholder comes back.

## Credit applications

The Financing page is a five-step credit application: the shopper, their home,
work and income, the vehicle and loan, then date of birth, Social Security
number or ITIN, driver's license, and the credit authorization. It has every
question from the two applications Axel sent (his Credit Acceptance link at
startyourcreditapproval.com and Manny Trucks' carsforsale.com form), in English
and Spanish, except the fax number and trade-in details (the dealership
doesn't take trade-ins). "Apply for financing" on each vehicle page opens it
with that car picked.

**How it stays private.** Applications hold Social Security numbers, so they
never go through email or FormSubmit.

1. In the shopper's browser, the answers are encrypted with the dealership's
   public key (`js/credit-crypto.js`: AES-256-GCM, with the AES key locked by
   RSA-OAEP 3072). Only the matching private key can open them.
2. The locked application is saved in Supabase through
   `submit_credit_application()`. Shoppers can't read anything back.
3. The private key is stored locked with the dealership's passphrase
   (PBKDF2-SHA-256, 600,000 rounds). The passphrase is never stored or sent
   anywhere. Reading an application takes a manager login **and** the
   passphrase, so the database, a leaked key, a backup, or someone with the
   Supabase dashboard (including the developer) sees only scrambled text.
4. FormSubmit sends a short alert to elevatellc47@gmail.com: name, phone,
   email, vehicle, a reference number like `EA-7K3M9Q`, and the text message
   consent. Never the SSN, birth date, license, address, employer, or income.
5. On the manager page, **Credit applications** asks for the passphrase,
   opens the applications in the page's memory only, and locks again on
   reload, sign-out, **Lock**, or after 15 minutes without activity. Each
   application shows everything the shopper entered, with the SSN hidden
   until **Show** is tapped, plus **Call**, **Email**, **Print**, and the exact
   consent wording they agreed to. **Text** shows only when they agreed to
   transactional texts.

**Setup (once, about 10 minutes):**

1. Supabase **SQL Editor > New query**: paste all of
   `supabase/credit-applications.sql` and click **Run**.
2. Upload the updated site files to GitHub (or push), and wait a few minutes
   for GitHub Pages.
3. With Axel, open `/manager/`, sign in, tap **Credit applications**, and have
   **him** type a passphrase (12+ characters; a short sentence works). He
   writes it down and keeps it at the dealership. Only people who know it can
   read applications, so you don't need to know it.
4. Send a test application from the Financing page, check the alert email,
   open it on the manager page, then delete it.

Until step 3 is done, the Financing page shows "Online applications aren't
available right now" with the phone number instead of failing silently.

**Passphrase:** **Change the passphrase** (under the list) keeps every
application readable. If it's forgotten, **Forgot the passphrase?** starts
over with a new one: new applications use it, and older ones stay locked
unless the old passphrase turns up. Nobody can recover a lost passphrase.

**Keeping and deleting:** federal rules (Regulation B) generally require
dealers who arrange financing to keep credit applications for 25 months after
the credit decision. Delete them on the manager page after that, or right away
if they're tests or spam.

**Safeguards Rule:** the FTC's Safeguards Rule covers dealers that arrange
financing. It requires customer information to be encrypted in transit and at
rest (this setup does both) and multi-factor authentication for anyone who
can get to it. Supabase supports authenticator-app sign-in for the manager
login if Axel wants to add it, and his email should have two-step
verification on.

**Limits:** the database accepts at most 30 applications in any 10 minutes
(a bot guard). Answers are stored in English (dropdown values), with the
shopper's language noted.

## Form emails

Every form (vehicle questions, test drives, contact) is emailed to
elevatellc47@gmail.com through [FormSubmit](https://formsubmit.co), and credit
applications send a short alert there (see "Credit applications"),
a free form-to-email service that needs no account. The address is in
`leadEndpoint` in `js/config.js`.

- **Activate it once.** The first form sent from the live site makes
  FormSubmit email an **Activate Form** button to that inbox. Click it.
  FormSubmit holds anything sent before activation (for 30 days) and delivers
  it afterward, and visitors see a normal confirmation either way. Check the
  spam folder the first time and mark the email "Not spam". Changing the
  address means activating again.
- **What arrives:** a table with one row per answer, in English even when the
  visitor used Spanish. Credit application alerts include only the name,
  phone, email, vehicle (stock number, price, VIN), reference number, and a
  link to the manager page. Every email also lists the language, the page,
  and the time sent (Chicago time), and a "Text messages" row saying whether
  the customer agreed to texts (see "Text messages").
  Subjects say what it is, like "Credit application from Jane Doe (2015
  Chevrolet Tahoe), EA-7K3M9Q", and Spanish ones end in "(en español)".
  Reply goes straight to the customer when they gave an email.
- **When nothing sends:** in the `--preview` build, in a file opened from the
  computer, and on a local test server (`localhost`), so testing never emails
  the dealership by accident. Those show "This is a preview, so nothing was
  sent" and log the email that would have gone out in the browser console.
  To send for real from a local server, add `?send=1` to the address, for
  example `http://localhost:8000/?send=1#financing`.
- **Spam:** each form has a hidden field that only bots fill in; those
  submissions are dropped.
- **If sending fails,** the form stays filled in and shows the phone number.
- **Hide the address (optional):** after activation FormSubmit sends a random
  string that can replace the email address in `leadEndpoint`.
- **Later:** to send leads to a CRM instead, change `leadEndpoint` and
  `leadEmail()` in `js/app.js`. Many dealer CRMs take leads by email in
  ADF/XML format.

Credit applications are the exception to "everything by email": the full
application is encrypted and saved for the manager page, and only a short
alert is emailed.

## Text messages (Twilio)

Every form (contact, vehicle question, financing) has two optional boxes for
texts from Elevate Auto Sales: one for marketing messages and one for
transactional messages (replies, appointment confirmations, service updates).
Twilio's A2P 10DLC review requires this: the boxes are separate, never
pre-checked, never required, and each names the dealership with message
rates, frequency, and STOP/HELP.

- **What arrives:** each lead email has a "Text messages" row saying whether
  the dealership may text that person, and the exact wording they checked,
  which is the record of their consent. Only text people whose email says
  it's OK. A customer who picks "Text" as the best way to reach them but
  leaves the boxes empty gets a call or email.
- **The wording** is `smsMarketing` and `smsTransactional` in `js/i18n.js`
  (English and Spanish). If it changes, update the "Text messages" section
  of `terms-of-use/index.html` to match, along with the effective date.
- **Legal pages:** `terms-of-use/` and `privacy-policy/` are plain pages that
  open without JavaScript, so Twilio's reviewers can read them. They're linked
  in the footer and inside the boxes. Twilio requires the privacy policy's
  statement that mobile numbers and text consent are never shared with third
  parties for marketing, so keep it.
- **Campaign addresses:** opt-in form `https://elevateautosales.org/contact-us/`
  (it forwards to the contact form), terms
  `https://elevateautosales.org/terms-of-use/`, privacy policy
  `https://elevateautosales.org/privacy-policy/`.

## Launch test

Once the site is online:

1. Add one real car on the manager page.
2. Open its page on a phone and check the price, details, and photos.
3. Send a credit application from the Financing page, picking that car
   (after the passphrase is set; see "Credit applications").
4. In elevatellc47@gmail.com (spam folder too), click **Activate Form** in
   FormSubmit's email. The application arrives right after.
5. Check the alert arrived without any sensitive details, open the full
   application on the manager page, and hit Reply on the email to confirm it
   goes to the address typed in the form.
6. Send one more form (a test drive or contact message) to confirm emails
   arrive without any extra step.

## Deploying

Any static host works: Netlify or Cloudflare Pages (drag the folder in) or
GitHub Pages. Point the dealership's domain at it.

## Before launch: placeholders and things to confirm

- [ ] **Logo:** the header logo is a vector recreation. Swap in the original
      files from whoever designed the banner (`logo()` and `emblem()` in `js/brand.js`).
- [ ] **Manager page:** finish the one-time setup in "Manager page" and add the first cars.
- [ ] **Hero:** swap the stock placeholder photo for the dealership's own video or photo of the lot.
- [ ] **About page:** the story is placeholder text.
- [ ] **Claims to confirm with the owner:** "a price on every car," "history
      reports on request," financing wording, and response-time language.
- [ ] **Form emails:** activate FormSubmit (see "Form emails") and run the launch test.
- [x] **Consent text** on forms: phone and email consent, plus the optional
      text message boxes (see "Text messages").
- [ ] **Credit applications:** run `supabase/credit-applications.sql`, have
      Axel set the passphrase, and send a test (see "Credit applications").
      Have his lender or attorney read the authorization wording (`terms1` to
      `terms3` in `js/i18n.js`).
- [ ] **Advertising rules:** the calculator is an estimate tool with a
      disclaimer. Avoid showing monthly payments on listings without the
      required financing disclosures, and confirm the fee disclaimer wording
      meets Illinois requirements.
- [ ] **Map:** replace the grey map box with a Google Maps embed once the
      Google Business Profile is live, and add a review link.
- [x] **Privacy policy page** and Terms of Use (`privacy-policy/`,
      `terms-of-use/`). The owner should read both, since they describe how
      the dealership handles customer information.
- [ ] **Spanish:** have a native speaker read through `js/i18n.js` (and decide whether to translate the tagline).

## Suggested next step

Later, consider moving to Astro so each vehicle gets its own
pre-rendered page that search engines index well, with separate `/es/` pages so
Spanish searches find the site too. The CSS and most of the
markup carry over directly.
