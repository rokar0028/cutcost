import { beforeEach, describe, expect, it, vi } from 'vitest';

// Fake tagged-template client: records the SQL text and the parameter values separately.
const calls: { text: string; values: unknown[] }[] = [];
let rows: Record<string, unknown>[] = [];
vi.mock('@neondatabase/serverless', () => ({
  neon: () => (strings: TemplateStringsArray, ...values: unknown[]) => {
    calls.push({ text: strings.join('$'), values });
    return Promise.resolve(rows);
  },
}));

import { getReport, saveReport } from '../lib/db';
import { calculateReport } from '../lib/engine';
import type { WorkloadLine } from '../lib/engine-types';

const line: WorkloadLine = {
  id: 'a', model: 'anthropic/claude-opus-5-5', requestsPerMonth: 1000, inputTokens: 1000, outputTokens: 500,
  taskType: 'chat', quality: 'frontier', prefixShare: 0, deferrableShare: 0,
};

describe('lib/db', () => {
  beforeEach(() => {
    calls.length = 0;
    rows = [];
    process.env.DATABASE_URL = 'postgres://test';
  });

  it('saves with a random 12-character id, passing every value as a parameter', async () => {
    const report = calculateReport([line]);
    const a = await saveReport([line], report);
    const b = await saveReport([line], report);
    expect(a).toMatch(/^[A-Za-z0-9_-]{12}$/);
    expect(a).not.toBe(b);
    expect(calls[0].text).not.toContain(a); // the id is a parameter, not spliced into the SQL
    expect(calls[0].values).toEqual([a, JSON.stringify([line]), JSON.stringify(report), '2026-12-21']);
  });

  it('rejects malformed ids without querying', async () => {
    expect(await getReport("x'; drop table reports;--")).toBeNull();
    expect(await getReport('short')).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('returns null for an unknown id and maps a found row', async () => {
    expect(await getReport('AAAAAAAAAAAA')).toBeNull();
    const result = calculateReport([line]);
    rows = [{ input: [line], result, checked: '2026-12-21' }];
    expect(await getReport('AAAAAAAAAAAA')).toEqual({ input: [line], result, pricesCheckedAt: '2026-12-21' });
  });

  it('fails clearly when DATABASE_URL is missing', async () => {
    delete process.env.DATABASE_URL;
    await expect(getReport('AAAAAAAAAAAA')).rejects.toThrow('DATABASE_URL is not set');
  });
});
