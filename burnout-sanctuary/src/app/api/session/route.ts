import { clientKey, issueToken, json, rateLimit, readJson, sameOrigin, verifyTurnstile } from '@/lib/server/guard';
import { sessionSchema } from '@/lib/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: 'forbidden' }, 403);
  try {
    const rl = await rateLimit(clientKey(req), 'session');
    if (!rl.ok) return json({ error: 'rate' }, 429, { 'Retry-After': String(rl.retryAfter) });

    const parsed = sessionSchema.safeParse(await readJson(req, 10_000));
    if (!parsed.success) return json({ error: 'bad_request' }, 400);
    if (!(await verifyTurnstile(parsed.data.turnstileToken))) return json({ error: 'challenge' }, 403);

    return json(issueToken());
  } catch {
    return json({ error: 'config' }, 500);
  }
}
