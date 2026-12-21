import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/db', () => ({ getReport: vi.fn() }));

import { generateMetadata } from '../app/r/[id]/page';
import Image from '../app/r/[id]/opengraph-image';
import { getReport } from '../lib/db';
import { calculateReport } from '../lib/engine';
import type { WorkloadLine } from '../lib/engine-types';

const line: WorkloadLine = {
  id: 'a', model: 'anthropic/claude-opus-5-5', requestsPerMonth: 100_000, inputTokens: 1000, outputTokens: 500,
  taskType: 'chat', quality: 'frontier', prefixShare: 0.8, deferrableShare: 0.5,
};
const params = Promise.resolve({ id: 'abcdefghijkl' });
const props = { params, searchParams: Promise.resolve({}) };
const store = (l: WorkloadLine) =>
  vi.mocked(getReport).mockResolvedValue({ input: [l], result: calculateReport([l]), pricesCheckedAt: '2026-12-17' });

describe('shared report', () => {
  beforeEach(() => vi.mocked(getReport).mockReset());

  it('puts the savings figure in the preview title with a large Twitter/X card', async () => {
    store(line);
    const m = await generateMetadata(props);
    expect(m.title).toContain('You could save $8,424 a year');
    expect(m.twitter).toMatchObject({ card: 'summary_large_image' });
  });

  it('never claims savings for a lean setup or an unknown report', async () => {
    store({ ...line, requestsPerMonth: 1000 }); // about $7/month
    expect((await generateMetadata(props)).title).toContain('already lean');
    vi.mocked(getReport).mockResolvedValue(null);
    expect((await generateMetadata(props)).title).toBe('Report not found | CutCost');
  });

  it('draws a PNG for a known and an unknown report', async () => {
    const isPng = async () => Buffer.from(await (await Image({ params })).arrayBuffer()).subarray(1, 4).toString() === 'PNG';
    store(line);
    expect(await isPng()).toBe(true);
    vi.mocked(getReport).mockResolvedValue(null);
    expect(await isPng()).toBe(true);
  });
});
