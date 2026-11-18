import { LIMITS } from '@/lib/config';
import { chatSchema } from '@/lib/schema';
import { clientKey, json, rateLimit, readJson, sameOrigin, verifyToken } from '@/lib/server/guard';
import { LlmError, llmConfigured, streamText } from '@/lib/server/llm';
import { buildSystemPrompt } from '@/prompts/compose';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// IMPORTANT: nothing in this file may log request bodies, headers, or model output.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'forbidden' }, 403);

  try {
    const rl = await rateLimit(clientKey(req), 'chat');
    if (!rl.ok) return json({ error: 'rate' }, 429, { 'Retry-After': String(rl.retryAfter) });
    if (!verifyToken(req.headers.get('x-session-token'))) return json({ error: 'session' }, 401);
  } catch {
    return json({ error: 'config' }, 500);
  }

  const parsed = chatSchema.safeParse(await readJson(req, LIMITS.maxBodyBytes));
  if (!parsed.success) return json({ error: 'bad_request' }, 400);
  const { persona, mode, summary, name, lang, messages } = parsed.data;

  if (!llmConfigured()) return json({ error: 'config' }, 500);

  const ac = new AbortController();
  const gen = streamText({
    system: buildSystemPrompt({ persona, mode, summary, name, lang }),
    messages,
    maxTokens: LIMITS.chatMaxTokens,
    signal: ac.signal,
  });

  // Wait for the first token so upstream failures can return a proper error status.
  let first: IteratorResult<string>;
  try {
    first = await gen.next();
  } catch (e) {
    if (e instanceof LlmError && e.kind === 'rate') return json({ error: 'rate' }, 429, { 'Retry-After': '30' });
    return json({ error: 'upstream' }, 502);
  }

  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        if (!first.done) controller.enqueue(enc.encode(first.value));
        for await (const t of gen) controller.enqueue(enc.encode(t));
        controller.close();
      } catch {
        controller.error(new Error('upstream'));
      }
    },
    cancel() {
      ac.abort();
    },
  });

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
