import Anthropic from '@anthropic-ai/sdk';
import { MODEL } from '@/lib/config';

// Provider switch. Default is Claude (ANTHROPIC_API_KEY). For a no-card setup use any
// OpenAI-compatible provider (e.g. Groq): LLM_PROVIDER=openai, LLM_API_KEY, LLM_BASE_URL, LLM_MODEL.
// IMPORTANT: never log prompts, messages or model output anywhere in this file.
export interface LlmMsg { role: 'user' | 'assistant'; content: string }
export class LlmError extends Error {
  constructor(public kind: 'rate' | 'upstream') { super(kind); }
}

type Provider = 'anthropic' | 'openai';

function provider(): Provider | null {
  const p = process.env.LLM_PROVIDER;
  if (p === 'openai') return process.env.LLM_API_KEY && process.env.LLM_MODEL ? 'openai' : null;
  if (p === 'anthropic' || !p) {
    if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
    if (!p && process.env.LLM_API_KEY && process.env.LLM_MODEL) return 'openai';
  }
  return null;
}

export const llmConfigured = () => provider() !== null;

interface Opts { system: string; messages: LlmMsg[]; maxTokens: number; signal?: AbortSignal }

function openaiRequest(o: Opts, stream: boolean) {
  const base = (process.env.LLM_BASE_URL ?? 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
  const e = process.env.LLM_REASONING_EFFORT;
  const effort = e === 'low' || e === 'medium' || e === 'high' ? e : undefined;
  return fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.LLM_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.LLM_MODEL,
      // Reasoning models (e.g. gpt-oss) spend part of this budget on hidden thinking, so add headroom.
      max_tokens: o.maxTokens + (effort ? 1000 : 0),
      ...(effort ? { reasoning_effort: effort } : {}),
      stream,
      messages: [{ role: 'system', content: o.system }, ...o.messages],
    }),
    cache: 'no-store',
    signal: o.signal,
  });
}

export async function* streamText(o: Opts): AsyncGenerator<string> {
  const p = provider();
  if (p === 'anthropic') {
    const stream = new Anthropic().messages.stream(
      { model: MODEL, max_tokens: o.maxTokens, system: o.system, messages: o.messages },
      { signal: o.signal },
    );
    try {
      for await (const ev of stream) {
        if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') yield ev.delta.text;
      }
    } catch (e) {
      if (e instanceof Anthropic.APIError && e.status === 429) throw new LlmError('rate');
      throw new LlmError('upstream');
    } finally {
      stream.abort();
    }
    return;
  }
  if (p !== 'openai') throw new LlmError('upstream');

  let res: Response;
  try { res = await openaiRequest(o, true); } catch { throw new LlmError('upstream'); }
  if (res.status === 429) throw new LlmError('rate');
  if (!res.ok || !res.body) throw new LlmError('upstream');

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buf += dec.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        try {
          const t = (JSON.parse(data) as { choices?: { delta?: { content?: unknown } }[] }).choices?.[0]?.delta?.content;
          if (typeof t === 'string' && t) yield t;
        } catch { /* ignore keep-alives and partial lines */ }
      }
    }
  } catch {
    throw new LlmError('upstream');
  } finally {
    reader.cancel().catch(() => {});
  }
}

export async function completeText(o: Opts): Promise<string> {
  const p = provider();
  if (p === 'anthropic') {
    try {
      const res = await new Anthropic().messages.create(
        { model: MODEL, max_tokens: o.maxTokens, system: o.system, messages: o.messages },
        { signal: o.signal },
      );
      return res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
    } catch (e) {
      throw new LlmError(e instanceof Anthropic.APIError && e.status === 429 ? 'rate' : 'upstream');
    }
  }
  if (p !== 'openai') throw new LlmError('upstream');
  let res: Response;
  try { res = await openaiRequest(o, false); } catch { throw new LlmError('upstream'); }
  if (res.status === 429) throw new LlmError('rate');
  if (!res.ok) throw new LlmError('upstream');
  try {
    const j = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
    const t = j.choices?.[0]?.message?.content;
    return typeof t === 'string' ? t.trim() : '';
  } catch { throw new LlmError('upstream'); }
}
