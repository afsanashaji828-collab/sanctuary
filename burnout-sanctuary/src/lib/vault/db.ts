import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Sealed } from './crypto';

export interface Meta {
  v: 1;
  salt: string;
  iterations: number;
  pass: Sealed;
  bio?: { credId: string; prfSalt: string; wrapped: Sealed };
}
export interface Rec extends Sealed { id: string; kind: 'session' | 'moods' | 'summaries' | 'prefs' }

interface Schema extends DBSchema {
  meta: { key: string; value: Meta };
  records: { key: string; value: Rec };
}

const NAME = 'sanctuary';
let conn: Promise<IDBPDatabase<Schema>> | null = null;

export function getDb() {
  conn ??= openDB<Schema>(NAME, 1, {
    upgrade(d) {
      d.createObjectStore('meta');
      d.createObjectStore('records', { keyPath: 'id' });
    },
    blocking() {
      // Another tab wants to delete or upgrade the DB (e.g. Burn Session): let go.
      conn?.then((d) => d.close()).catch(() => {});
      conn = null;
    },
    terminated() {
      conn = null;
    },
  });
  return conn;
}

export async function closeDb() {
  if (!conn) return;
  try {
    (await conn).close();
  } catch {
    /* ignore */
  }
  conn = null;
}

export async function wipeDb() {
  await closeDb();
  await new Promise<void>((resolve) => {
    const r = indexedDB.deleteDatabase(NAME);
    r.onsuccess = r.onerror = r.onblocked = () => resolve();
  });
}
