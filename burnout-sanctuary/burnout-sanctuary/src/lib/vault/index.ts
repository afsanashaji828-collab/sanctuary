import type { Lang, MoodEntry, Session, SummaryEntry } from '@/lib/types';
import {
  PBKDF2_ITERATIONS, decryptJSON, encryptJSON, fromB64, newMasterKey, passphraseWrapKey, randomBytes,
  secretWrapKey, toB64, unwrapMaster, wrapMaster,
} from './crypto';
import { closeDb, getDb, wipeDb, type Meta, type Rec } from './db';
import { getSecret, registerCredential } from './webauthn';

// The working key lives only in this module variable: never in storage, never logged.
let key: CryptoKey | null = null;

export const isUnlocked = () => key !== null;
export function lock() { key = null; }

function need(): CryptoKey {
  if (!key) throw new Error('locked');
  return key;
}

export async function status(): Promise<'none' | 'locked'> {
  const meta = await (await getDb()).get('meta', 'main');
  return meta ? 'locked' : 'none';
}

export async function hasBiometric(): Promise<boolean> {
  const meta = await (await getDb()).get('meta', 'main');
  return !!meta?.bio;
}

export async function createVault(pass: string, iterations = PBKDF2_ITERATIONS): Promise<void> {
  const db = await getDb();
  if (await db.get('meta', 'main')) throw new Error('exists');
  const salt = randomBytes(16);
  const wk = await passphraseWrapKey(pass, salt, iterations);
  const master = await newMasterKey();
  const wrapped = await wrapMaster(master, wk);
  const meta: Meta = { v: 1, salt: toB64(salt), iterations, pass: wrapped };
  await db.put('meta', meta, 'main');
  key = await unwrapMaster(wrapped, wk, false); // working copy is non-extractable
}

export async function unlockWithPassphrase(pass: string): Promise<boolean> {
  const meta = await (await getDb()).get('meta', 'main');
  if (!meta) return false;
  try {
    const wk = await passphraseWrapKey(pass, fromB64(meta.salt), meta.iterations);
    key = await unwrapMaster(meta.pass, wk, false);
    return true;
  } catch {
    return false;
  }
}

export async function unlockWithBiometric(): Promise<boolean> {
  const meta = await (await getDb()).get('meta', 'main');
  if (!meta?.bio) return false;
  try {
    const secret = await getSecret(fromB64(meta.bio.credId), fromB64(meta.bio.prfSalt));
    key = await unwrapMaster(meta.bio.wrapped, await secretWrapKey(secret), false);
    return true;
  } catch {
    return false;
  }
}

/** Requires the passphrase so the master key can be briefly extractable for re-wrapping. */
export async function enableBiometric(pass: string): Promise<void> {
  const db = await getDb();
  const meta = await db.get('meta', 'main');
  if (!meta) throw new Error('no-vault');
  const wk = await passphraseWrapKey(pass, fromB64(meta.salt), meta.iterations);
  const master = await unwrapMaster(meta.pass, wk, true); // throws on wrong passphrase
  const prfSalt = randomBytes(32);
  const credId = await registerCredential(prfSalt);
  const secret = await getSecret(credId, prfSalt);
  const wrapped = await wrapMaster(master, await secretWrapKey(secret));
  await db.put('meta', { ...meta, bio: { credId: toB64(credId), prfSalt: toB64(prfSalt), wrapped } }, 'main');
}

export async function disableBiometric(): Promise<void> {
  const db = await getDb();
  const meta = await db.get('meta', 'main');
  if (!meta) return;
  const { bio: _bio, ...rest } = meta;
  void _bio;
  await db.put('meta', rest, 'main');
}

// ---------- encrypted records ----------
async function put(kind: Rec['kind'], id: string, value: unknown) {
  const sealed = await encryptJSON(need(), value);
  await (await getDb()).put('records', { id, kind, ...sealed });
}

async function read<T>(id: string): Promise<T | null> {
  const rec = await (await getDb()).get('records', id);
  if (!rec) return null;
  try {
    return await decryptJSON<T>(need(), rec);
  } catch {
    return null;
  }
}

export const newId = () => `s_${crypto.randomUUID()}`;

export async function saveSession(s: Session) { await put('session', s.id, s); }
export async function deleteSession(id: string) { await (await getDb()).delete('records', id); }

export async function listSessions(): Promise<Session[]> {
  const recs = (await (await getDb()).getAll('records')).filter((r) => r.kind === 'session');
  const out: Session[] = [];
  for (const r of recs) {
    try { out.push(await decryptJSON<Session>(need(), r)); } catch { /* skip unreadable */ }
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getMoods(): Promise<MoodEntry[]> { return (await read<MoodEntry[]>('moods')) ?? []; }
export async function addMood(m: MoodEntry) {
  const all = await getMoods();
  await put('moods', 'moods', [...all, m].slice(-500));
}

export async function getSummaries(): Promise<SummaryEntry[]> { return (await read<SummaryEntry[]>('summaries')) ?? []; }
export async function addSummary(text: string) {
  const all = await getSummaries();
  await put('summaries', 'summaries', [...all, { at: Date.now(), text }].slice(-10));
}

export interface Prefs { name?: string; lang?: Lang }
export async function getPrefs(): Promise<Prefs> { return (await read<Prefs>('prefs')) ?? {}; }
export async function setPrefs(p: Prefs) { await put('prefs', 'prefs', p); }

/** Newest summaries first, capped to what the server accepts. */
export async function recentSummary(maxChars = 1400): Promise<string> {
  const all = (await getSummaries()).slice().reverse();
  let out = '';
  for (const s of all.slice(0, 3)) {
    if ((out + s.text).length > maxChars) break;
    out += (out ? '\n\n' : '') + s.text;
  }
  return out;
}

// ---------- backup / burn ----------
export async function exportBackup(): Promise<string> {
  const db = await getDb();
  return JSON.stringify({
    format: 'sanctuary-backup',
    v: 1,
    meta: await db.get('meta', 'main'),
    records: await db.getAll('records'),
  });
}

function validBackup(p: unknown): p is { meta: Meta; records: Rec[] } {
  if (!p || typeof p !== 'object') return false;
  const o = p as Record<string, unknown>;
  if (o.format !== 'sanctuary-backup' || o.v !== 1) return false;
  const m = o.meta as Meta | undefined;
  const sealed = (x: unknown) =>
    !!x && typeof (x as Rec).iv === 'string' && typeof (x as Rec).ct === 'string';
  if (!m || typeof m.salt !== 'string' || typeof m.iterations !== 'number' || !sealed(m.pass)) return false;
  if (m.iterations < 100_000 || m.iterations > 5_000_000) return false;
  if (!Array.isArray(o.records)) return false;
  return (o.records as Rec[]).every(
    (r) => typeof r.id === 'string' && ['session', 'moods', 'summaries', 'prefs'].includes(r.kind) && sealed(r),
  );
}

export async function importBackup(json: string): Promise<boolean> {
  let parsed: unknown;
  try { parsed = JSON.parse(json); } catch { return false; }
  if (!validBackup(parsed)) return false;
  const db = await getDb();
  const tx = db.transaction(['meta', 'records'], 'readwrite');
  await tx.objectStore('records').clear();
  await tx.objectStore('meta').clear();
  await tx.objectStore('meta').put(parsed.meta, 'main');
  for (const r of parsed.records) await tx.objectStore('records').put(r);
  await tx.done;
  key = null;
  return true;
}

/** Burn Session: forget the key, delete the database, clear web storage. Works even while locked. */
export async function burn(): Promise<void> {
  key = null;
  await closeDb();
  await wipeDb();
  try { if (typeof localStorage !== 'undefined') localStorage.clear(); } catch { /* ignore */ }
  try { if (typeof sessionStorage !== 'undefined') sessionStorage.clear(); } catch { /* ignore */ }
  try {
    if (typeof caches !== 'undefined') for (const k of await caches.keys()) await caches.delete(k);
  } catch { /* ignore */ }
}
