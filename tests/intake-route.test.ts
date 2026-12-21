import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/limits', async (orig) => ({
  ...(await orig<typeof import('../lib/limits')>()),
  hit: vi.fn(async () => true),
  pruneCounters: vi.fn(async () => {}),
}));

import { POST } from '../app/api/intake/route';
import { hit } from '../lib/limits';

const reply = {
  lines: [{
    label: 'Support bot', model: 'openai/gpt-6.2-sol', requestsPerMonth: 40000, inputTokens: 1000, outputTokens: 300,
    taskType: 'chat', quality: 'good_enough', prefixShare: 0.7, deferrableShare: 0, inferred: ['inputTokens'],
  }],
};
const gemini = (text: string) =>
  vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text }] } }] }));
const post = (text: unknown, headers: Record<string, string> = {}) =>
  POST(new Request('http://localhost/api/intake', { method: 'POST', headers, body: JSON.stringify({ text }) }));

describe('POST /api/intake', () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.IP_HASH_SECRET = 'test-secret';
    delete process.env.INTAKE_DISABLED;
    vi.mocked(hit).mockReset().mockResolvedValue(true);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('returns validated lines for a good Gemini reply', async () => {
    vi.stubGlobal('fetch', gemini(JSON.stringify(reply)));
    const res = await post('Support bot, 40k chats a month, long system prompt');
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.lines[0]).toMatchObject({ model: 'openai/gpt-6.2-sol', requestsPerMonth: 40000 });
  });

  it('falls back with "invalid" when Gemini returns data that fails the schema', async () => {
    vi.stubGlobal('fetch', gemini(JSON.stringify({ lines: [{ ...reply.lines[0], deferrableShare: 100 }] })));
    const res = await post('Support bot');
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('rejects text over 2,000 characters before any limit or LLM call', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const res = await post('x'.repeat(2001));
    expect(res.status).toBe(413);
    expect(hit).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('stops at the per-IP limit and at the daily cap without calling Gemini', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.mocked(hit).mockResolvedValueOnce(false);
    expect((await post('Support bot')).status).toBe(429);
    vi.mocked(hit).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const capped = await post('Support bot');
    expect(capped.status).toBe(503);
    expect(await capped.json()).toMatchObject({ reason: 'cap' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('retries once when Gemini says 503, then returns the lines', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] }));
    vi.stubGlobal('fetch', fetch);
    const res = await post('Support bot');
    expect(res.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives up with "busy" after two 429s, and never retries a 400', async () => {
    const busy = vi.fn(async () => new Response('slow down', { status: 429 }));
    vi.stubGlobal('fetch', busy);
    const res = await post('Support bot');
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ reason: 'busy' });
    expect(busy).toHaveBeenCalledTimes(2);

    const bad = vi.fn(async () => new Response('bad request', { status: 400 }));
    vi.stubGlobal('fetch', bad);
    expect((await post('Support bot')).status).toBe(502);
    expect(bad).toHaveBeenCalledTimes(1);
  });

  it('falls back with "timeout" when Gemini is too slow', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new DOMException('The operation timed out.', 'TimeoutError');
    }));
    const res = await post('Support bot');
    expect(res.status).toBe(504);
    expect(await res.json()).toMatchObject({ reason: 'timeout' });
  });

  it('works as "disabled" with no API key or the kill switch on (AI turned off)', async () => {
    delete process.env.GEMINI_API_KEY;
    expect(await (await post('Support bot')).json()).toMatchObject({ ok: false, reason: 'disabled' });
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.INTAKE_DISABLED = '1';
    expect((await post('Support bot')).status).toBe(503);
  });

  it('is "disabled" without IP_HASH_SECRET, so the LLM is never called without the limiter', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    delete process.env.IP_HASH_SECRET;
    expect(await (await post('Support bot')).json()).toMatchObject({ reason: 'disabled' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('says "busy" when Gemini answers 503 or 429, and "error" for other HTTP failures', async () => {
    for (const [status, reason] of [[503, 'busy'], [429, 'busy'], [500, 'error']] as const) {
      vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status })));
      expect(await (await post('Support bot')).json()).toMatchObject({ ok: false, reason });
    }
  });

  it('really aborts a hanging Gemini call with the timeout signal', async () => {
    const real = AbortSignal.timeout.bind(AbortSignal);
    const spy = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => real(50));
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_, reject) => {
      init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
    })));
    const res = await post('Support bot');
    expect(res.status).toBe(504);
    expect(spy).toHaveBeenCalledWith(10_000);
    spy.mockRestore();
  });

  it('rejects a body that is not JSON text with "bad_request"', async () => {
    const res = await POST(new Request('http://localhost/api/intake', { method: 'POST', body: 'not json' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ reason: 'bad_request' });
    expect(await (await post(42)).json()).toMatchObject({ reason: 'bad_request' });
  });

  it('skips the AI for EEA, Swiss and UK visitors', async () => {
    const res = await post('Support bot', { 'x-vercel-ip-country': 'DE' });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ reason: 'region' });
  });
});
