// All encryption uses the native Web Crypto API. No custom crypto, no extra libraries.
const te = new TextEncoder();
const td = new TextDecoder();

export const PBKDF2_ITERATIONS = 600_000;

export interface Sealed { iv: string; ct: string }

export function toB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

export function fromB64(s: string) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function randomBytes(n: number) {
  return crypto.getRandomValues(new Uint8Array(n));
}

/** Wrapping key derived from the user's passphrase. Non-extractable. */
export async function passphraseWrapKey(pass: string, salt: Uint8Array<ArrayBuffer>, iterations = PBKDF2_ITERATIONS) {
  const base = await crypto.subtle.importKey('raw', te.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

/** Wrapping key derived from a high-entropy secret (WebAuthn PRF output). */
export async function secretWrapKey(secret: ArrayBuffer) {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('sanctuary-wrap-v1') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

/** Extractable only so it can be wrapped once; the working copy is always unwrapped as non-extractable. */
export function newMasterKey() {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

export async function wrapMaster(master: CryptoKey, wrapKey: CryptoKey): Promise<Sealed> {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.wrapKey('raw', master, wrapKey, { name: 'AES-GCM', iv });
  return { iv: toB64(iv), ct: toB64(ct) };
}

export function unwrapMaster(w: Sealed, wrapKey: CryptoKey, extractable = false) {
  return crypto.subtle.unwrapKey(
    'raw',
    fromB64(w.ct),
    wrapKey,
    { name: 'AES-GCM', iv: fromB64(w.iv) },
    { name: 'AES-GCM', length: 256 },
    extractable,
    ['encrypt', 'decrypt'],
  );
}

/** Fresh random 96-bit IV for every single encryption. */
export async function encryptJSON(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(value)));
  return { iv: toB64(iv), ct: toB64(ct) };
}

export async function decryptJSON<T>(key: CryptoKey, s: Sealed): Promise<T> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(s.iv) }, key, fromB64(s.ct));
  return JSON.parse(td.decode(pt)) as T;
}
