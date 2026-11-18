import { getTurnstileToken } from './turnstile';
import type { Lang, Mode, Msg, Persona } from './types';
import { LIMITS } from './config';

export type ApiCode = 'rate' | 'session' | 'upstream' | 'network' | 'bad';
export class ApiError extends Error {
  constructor(public code: ApiCode, public retryAfter = 30) {
    super(code);
  }
}

let token: string | null = null;
let tokenExp = 0;

async function refreshSession(): Promise<void> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  let ts: string | undefined;
  if (siteKey) {
    try { ts = await getTurnstileToken(siteKey); } catch { throw new ApiError('session'); }
  }
  let r: Response;
  try {
    r = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turnstileToken: ts }),
      cache: 'no-store',
    });
  } catch { throw new ApiError('network'); }
  if (r.status === 429) throw new ApiError('rate', Number(r.headers.get('retry-after') ?? 30));
  if (!r.ok) throw new ApiError('session');
  const j = (await r.json()) as { token: string; expiresAt: number };
  token = j.token;
  tokenExp = j.expiresAt * 1000;
}

async function post(path: string, body: unknown, signal?: AbortSignal, retried = false): Promise<Response> {
  if (!token || Date.now() > tokenExp - 60_000) await refreshSession();
  let r: Response;
  try {
    r = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-session-token': token ?? '' },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new ApiError('network');
  }
  if (r.status === 401 && !retried) {
    token = null;
    return post(path, body, signal, true);
  }
  if (r.status === 429) throw new ApiError('rate', Number(r.headers.get('retry-after') ?? 30));
  if (r.status === 401) throw new ApiError('session');
  if (r.status === 400) throw new ApiError('bad');
  if (!r.ok) throw new ApiError('upstream');
  return r;
}

/** The API needs a user-first conversation within server limits. */
export function trimForApi(messages: Msg[]): { role: Msg['role']; content: string }[] {
  // Strip local-only metadata: the server accepts exactly {role, content}.
  const tail = messages.slice(-LIMITS.maxMessages).map((m) => ({ role: m.role, content: m.content }));
  while (tail.length && tail[0].role !== 'user') tail.shift();
  return tail;
}

export async function* streamChat(
  body: { persona: Persona; mode: Mode; summary?: string; name?: string; lang?: Lang; messages: Msg[] },
  signal: AbortSignal,
): AsyncGenerator<string> {
  const res = await post('/api/chat', { ...body, messages: trimForApi(body.messages) }, signal);
  if (!res.body) throw new ApiError('upstream');
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      yield dec.decode(value, { stream: true });
    }
  } catch (e) {
    if (signal.aborted) return;
    throw e instanceof ApiError ? e : new ApiError('network');
  }
}

export async function summarize(messages: Msg[]): Promise<string | null> {
  try {
    const trimmed = trimForApi(messages).slice(-LIMITS.maxMessages);
    if (trimmed.length < 2) return null;
    const res = await post('/api/summarize', { messages: trimmed });
    const j = (await res.json()) as { summary?: string };
    return j.summary?.trim() || null;
  } catch {
    return null;
  }
}
