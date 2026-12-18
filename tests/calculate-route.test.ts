import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/db', () => ({ saveReport: vi.fn(async () => 'abcdefghijkl') }));
vi.mock('../lib/limits', async (orig) => ({ ...(await orig<typeof import('../lib/limits')>()), hit: vi.fn(async () => true) }));

import { POST } from '../app/api/calculate/route';
import { saveReport } from '../lib/db';
import { hit } from '../lib/limits';
import { calculateReport } from '../lib/engine';
import type { WorkloadLine } from '../lib/engine-types';

const captionBot: WorkloadLine = {
  id: 'a', model: 'anthropic/claude-opus-5-5', requestsPerMonth: 100_000, inputTokens: 1000, outputTokens: 500,
  taskType: 'chat', quality: 'frontier', prefixShare: 0.8, deferrableShare: 0.5,
};
const post = (body: unknown) =>
  POST(new Request('http://localhost/api/calculate', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));

describe('POST /api/calculate', () => {
  beforeEach(() => {
    vi.mocked(saveReport).mockClear();
    vi.mocked(hit).mockResolvedValue(true);
    process.env.IP_HASH_SECRET = 'test-secret';
  });

  it('returns 429 past the per-IP limit and saves nothing', async () => {
    vi.mocked(hit).mockResolvedValueOnce(false);
    expect((await post({ lines: [captionBot] })).status).toBe(429);
    expect(saveReport).not.toHaveBeenCalled();
  });

  it('still calculates if the limiter is down (fails open)', async () => {
    vi.mocked(hit).mockRejectedValueOnce(new Error('neon down'));
    expect((await post({ lines: [captionBot] })).status).toBe(200);
  });

  it('returns an id for valid input and saves input and result', async () => {
    const res = await post({ lines: [captionBot] });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 'abcdefghijkl' });
    expect(saveReport).toHaveBeenCalledTimes(1);
  });

  it('stores exactly what the engine calculates', async () => {
    await post({ lines: [captionBot] });
    const [input, result] = vi.mocked(saveReport).mock.calls[0];
    expect(input).toEqual([captionBot]);
    expect(result).toEqual(calculateReport([captionBot]));
    expect(result.currentMonthly).toBeCloseTo(1400, 6);
    expect(result.optimisedMonthly).toBeCloseTo(697.96608, 6);
  });

  it('rejects invalid input with 400 and saves nothing', async () => {
    const res = await post({ lines: [{ ...captionBot, prefixShare: 2 }] });
    expect(res.status).toBe(400);
    expect((await res.json()).issues[0].path).toEqual(['lines', 0, 'prefixShare']);
    expect((await post('not json')).status).toBe(400);
    expect(saveReport).not.toHaveBeenCalled();
  });

  it('returns 500 with a plain message when saving fails', async () => {
    vi.mocked(saveReport).mockRejectedValueOnce(new Error('neon down'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => {});
    const res = await post({ lines: [captionBot] });
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('Could not save the report. Please try again.');
  });

  it('rejects oversized bodies with 413', async () => {
    const res = await post({ lines: [captionBot], pad: 'x'.repeat(60_000) });
    expect(res.status).toBe(413);
  });
});
