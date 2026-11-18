import { LIMITS } from '@/lib/config';
import { summarizeSchema } from '@/lib/schema';
import { clientKey, json, rateLimit, readJson, sameOrigin, verifyToken } from '@/lib/server/guard';
import { LlmError, completeText, llmConfigured } from '@/lib/server/llm';
import { summarizerPrompt } from '@/prompts/compose';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// IMPORTANT: nothing in this file may log request bodies or model output.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'forbidden' }, 403);
  try {
    const rl = await rateLimit(clientKey(req), 'chat');
    if (!rl.ok) return json({ error: 'rate' }, 429, { 'Retry-After': String(rl.retryAfter) });
    if (!verifyToken(req.headers.get('x-session-token'))) return json({ error: 'session' }, 401);
  } catch {
    return json({ error: 'config' }, 500);
  }

  const parsed = summarizeSchema.safeParse(await readJson(req, LIMITS.maxBodyBytes));
  if (!parsed.success) return json({ error: 'bad_request' }, 400);
  if (!llmConfigured()) return json({ error: 'config' }, 500);

  const transcript = parsed.data.messages
    .map((m) => `${m.role === 'user' ? 'Person' : 'Companion'}: ${m.content}`)
    .join('\n\n');

  try {
    const text = await completeText({
      system: summarizerPrompt,
      messages: [{ role: 'user', content: transcript }],
      maxTokens: LIMITS.summaryMaxTokens,
    });
    return json({ summary: text.slice(0, 800) });
  } catch (e) {
    if (e instanceof LlmError && e.kind === 'rate') return json({ error: 'rate' }, 429, { 'Retry-After': '30' });
    return json({ error: 'upstream' }, 502);
  }
}
