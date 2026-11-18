import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LlmError, completeText, llmConfigured, streamText } from '@/lib/server/llm';

const sse = (lines: string[], status = 200) =>
  new Response(new ReadableStream({ start(c) { const e = new TextEncoder(); lines.forEach((l) => c.enqueue(e.encode(l))); c.close(); } }), { status });

const env = { ...process.env };
beforeEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  process.env.LLM_PROVIDER = 'openai';
  process.env.LLM_API_KEY = 'k';
  process.env.LLM_MODEL = 'm';
  process.env.LLM_BASE_URL = 'https://llm.test/v1';
});
afterEach(() => { process.env = { ...env }; vi.unstubAllGlobals(); });

describe('openai-compatible provider', () => {
  it('is configured only when key and model are set', () => {
    expect(llmConfigured()).toBe(true);
    delete process.env.LLM_MODEL;
    expect(llmConfigured()).toBe(false);
  });

  it('streams deltas, handles split chunks, keep-alives and [DONE]', async () => {
    const f = vi.fn(async () => sse([
      ': keep-alive\n\n',
      'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\ndata: {"choices":[{"delta":{"con',
      'tent":"lo"}}]}\n\n',
      'data: {"choices":[{"delta":{}}]}\n\n',
      'data: [DONE]\n\n',
    ]));
    vi.stubGlobal('fetch', f);
    let out = '';
    for await (const t of streamText({ system: 's', messages: [{ role: 'user', content: 'hi' }], maxTokens: 10 })) out += t;
    expect(out).toBe('Hello');
    const call = f.mock.calls[0] as unknown as [string, { body: string; headers: Record<string, string> }];
    expect(call[0]).toBe('https://llm.test/v1/chat/completions');
    const sent = JSON.parse(call[1].body);
    expect(sent.messages[0]).toEqual({ role: 'system', content: 's' });
    expect(sent.stream).toBe(true);
  });

  it('adds reasoning effort and token headroom only when configured', async () => {
    const f = vi.fn(async () => sse(['data: [DONE]\n\n']));
    vi.stubGlobal('fetch', f);
    for await (const _ of streamText({ system: 's', messages: [], maxTokens: 900 })) void _;
    let sent = JSON.parse((f.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(sent.reasoning_effort).toBeUndefined();
    expect(sent.max_tokens).toBe(900);
    process.env.LLM_REASONING_EFFORT = 'low';
    for await (const _ of streamText({ system: 's', messages: [], maxTokens: 900 })) void _;
    sent = JSON.parse((f.mock.calls[1] as unknown as [string, { body: string }])[1].body);
    expect(sent.reasoning_effort).toBe('low');
    expect(sent.max_tokens).toBe(1900);
  });

  it('maps 429 to a rate error and other failures to upstream', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('x', { status: 429 })));
    await expect(streamText({ system: 's', messages: [], maxTokens: 1 }).next()).rejects.toMatchObject({ kind: 'rate' });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('x', { status: 500 })));
    await expect(streamText({ system: 's', messages: [], maxTokens: 1 }).next()).rejects.toBeInstanceOf(LlmError);
  });

  it('completes non-streaming', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: ' summary ' } }] }))));
    expect(await completeText({ system: 's', messages: [{ role: 'user', content: 'x' }], maxTokens: 5 })).toBe('summary');
  });
});
