/* ==========================================================================
   Credit application encryption, shared by the Financing page and the
   manager page. Uses only the browser's built-in Web Crypto API.

   Every application is encrypted in the shopper's browser before it's sent:
   a new AES-256-GCM key locks the answers, and the dealership's public key
   (RSA-OAEP, 3072-bit, SHA-256) locks that AES key. Only the matching
   private key can open it.

   The private key is stored in the database locked with a key made from the
   dealership's passphrase (PBKDF2-SHA-256, 600,000 rounds). So the database,
   and anyone who can see into it (including the developer), holds only
   locked applications. Reading one takes a manager login AND the passphrase.
   ========================================================================== */
(function (root) {
  'use strict';

  const cryptoApi = root.crypto;
  const subtle = cryptoApi && cryptoApi.subtle;
  const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
  const ITERATIONS = 600000;
  const VERSION = 1;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  // Ties each locked application to this format, so a blob made for
  // anything else can't be passed off as an application.
  const AAD = encoder.encode('elevate-credit-app:v1');

  function toB64(buf) {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function fromB64(b64) {
    const s = atob(String(b64 || ''));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i);
    return out;
  }
  const random = (n) => cryptoApi.getRandomValues(new Uint8Array(n));
  // Phone keyboards sometimes add a space at the end; ignore it either way.
  const normalizePassphrase = (p) => String(p || '').normalize('NFC').trim();

  // Web Crypto only exists on secure (https) pages.
  const available = () => !!(subtle && cryptoApi.getRandomValues);

  async function passphraseKey(passphrase, salt, iterations) {
    const base = await subtle.importKey('raw', encoder.encode(normalizePassphrase(passphrase)), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey']);
  }

  // Lock a private key with a passphrase. Returns the columns the database stores.
  async function lockPrivateKey(privateKey, passphrase) {
    const salt = random(16);
    const iv = random(12);
    const kek = await passphraseKey(passphrase, salt, ITERATIONS);
    const wrapped = await subtle.wrapKey('pkcs8', privateKey, kek, { name: 'AES-GCM', iv });
    return { private_key_wrapped: toB64(wrapped), private_key_iv: toB64(iv), kdf_salt: toB64(salt), kdf_iterations: ITERATIONS };
  }

  // Manager: make the dealership's key pair, locked with the passphrase.
  async function createKey(passphrase) {
    const pair = await subtle.generateKey({ ...RSA, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']);
    const locked = await lockPrivateKey(pair.privateKey, passphrase);
    return { public_key: toB64(await subtle.exportKey('spki', pair.publicKey)), ...locked };
  }

  // Manager: open the private key. Rejects if the passphrase is wrong.
  // extractable is only for changing the passphrase (the key is locked again).
  async function unlockKey(record, passphrase, { extractable = false } = {}) {
    const kek = await passphraseKey(passphrase, fromB64(record.kdf_salt), Number(record.kdf_iterations));
    return subtle.unwrapKey('pkcs8', fromB64(record.private_key_wrapped), kek, { name: 'AES-GCM', iv: fromB64(record.private_key_iv) }, RSA, extractable, ['decrypt', 'unwrapKey']);
  }

  // Financing page: lock one application with the public key.
  async function seal(publicKeyB64, data) {
    const publicKey = await subtle.importKey('spki', fromB64(publicKeyB64), RSA, false, ['encrypt', 'wrapKey']);
    const key = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
    const iv = random(12);
    const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: AAD }, key, encoder.encode(JSON.stringify(data)));
    const wrapped = await subtle.wrapKey('raw', key, publicKey, { name: 'RSA-OAEP' });
    return { wrapped_key: toB64(wrapped), iv: toB64(iv), ciphertext: toB64(ciphertext), enc_version: VERSION };
  }

  // Manager: open one application with an unlocked private key.
  async function open(privateKey, row) {
    const key = await subtle.unwrapKey('raw', fromB64(row.wrapped_key), privateKey, { name: 'RSA-OAEP' }, { name: 'AES-GCM' }, false, ['decrypt']);
    const plain = await subtle.decrypt({ name: 'AES-GCM', iv: fromB64(row.iv), additionalData: AAD }, key, fromB64(row.ciphertext));
    return JSON.parse(decoder.decode(plain));
  }

  root.ElevateCrypto = { available, createKey, lockPrivateKey, unlockKey, seal, open, ITERATIONS, VERSION };
})(typeof window !== 'undefined' ? window : globalThis);
