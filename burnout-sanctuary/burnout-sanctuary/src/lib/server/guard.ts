import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Redis } from '@upstash/redis';

const isProd = process.env.NODE_ENV === 'production';

function secret(name: 'SESSION_SECRET' | 'RATE_SALT'): string {
  const v = process.env[name];
  if (v) return v;
  if (isProd) throw new Error(`missing ${name}`);
  return `dev-${name}`;
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  });
}

/** Browsers always send Origin on same-origin POSTs. Reject anything else. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Salted HMAC of the IP. The raw IP is never stored or logged. */
export function clientKey(req: Request): string {
  const xff = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = xff || req.headers.get('x-real-ip') || 'unknown';
  return createHmac('sha256', secret('RATE_SALT')).update(ip).digest('hex').slice(0, 32);
}

// ---------- rate limiting (fixed window counters) ----------
let redis: Redis | null | undefined;
function getRedis(): Redis | null {
  if (redis !== undefined) return redis;
  redis =
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN ? Redis.fromEnv() : null;
  return redis;
}

const mem = new Map<string, { n: number; exp: number }>();
function memIncr(k: string, ttl: number): number {
  const now = Date.now();
  if (mem.size > 5000) for (const [kk, v] of mem) if (v.exp < now) mem.delete(kk);
  const e = mem.get(k);
  if (!e || e.exp < now) {
    mem.set(k, { n: 1, exp: now + ttl * 1000 });
    return 1;
  }
  e.n += 1;
  return e.n;
}

async function incr(k: string, ttl: number): Promise<number> {
  const r = getRedis();
  if (r) {
    try {
      const res = await r.pipeline().incr(k).expire(k, ttl, 'NX').exec<[number, number]>();
      return res[0];
    } catch {
      // Redis down: fall back to a per-instance counter rather than failing open.
    }
  }
  return memIncr(k, ttl);
}

export type Scope = 'chat' | 'session';
const PER_MINUTE: Record<Scope, number> = { chat: 12, session: 10 };
const PER_DAY = 400;

export async function rateLimit(key: string, scope: Scope): Promise<{ ok: true } | { ok: false; retryAfter: number }> {
  const now = Math.floor(Date.now() / 1000);
  const minute = Math.floor(now / 60);
  const day = Math.floor(now / 86400);

  const m = await incr(`m:${scope}:${key}:${minute}`, 70);
  if (m > PER_MINUTE[scope]) return { ok: false, retryAfter: 60 - (now % 60) };

  if (scope === 'chat') {
    const d = await incr(`d:${key}:${day}`, 90000);
    if (d > PER_DAY) return { ok: false, retryAfter: 3600 };
    const cap = Number(process.env.GLOBAL_DAILY_CAP ?? 5000);
    const g = await incr(`g:${day}`, 90000);
    if (g > cap) return { ok: false, retryAfter: 3600 };
  }
  return { ok: true };
}

// ---------- stateless session tokens (no identity inside) ----------
const sign = (payload: string) => createHmac('sha256', secret('SESSION_SECRET')).update(payload).digest('hex');

export function issueToken(ttlSec = 7200): { token: string; expiresAt: number } {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${exp}.${randomBytes(8).toString('hex')}`;
  return { token: `${payload}.${sign(payload)}`, expiresAt: exp };
}

export function verifyToken(token: string | null): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [exp, nonce, sig] = parts;
  if (!(Number(exp) > Math.floor(Date.now() / 1000))) return false;
  const expected = Buffer.from(sign(`${exp}.${nonce}`));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export async function verifyTurnstile(token: string | undefined): Promise<boolean> {
  const s = process.env.TURNSTILE_SECRET_KEY;
  if (!s) return true; // bot protection not configured
  if (!token) return false;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: s, response: token }),
      cache: 'no-store',
    });
    const j = (await r.json()) as { success?: boolean };
    return j.success === true;
  } catch {
    return false;
  }
}

export async function readJson(req: Request, maxBytes: number): Promise<unknown | undefined> {
  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > maxBytes) return undefined;
  const raw = await req.text();
  if (raw.length > maxBytes) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}
