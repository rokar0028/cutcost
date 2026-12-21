import { expect, test } from 'vitest';
import { MODELS } from '../lib/pricing';

test('every model has a sourced, positive, internally consistent price', () => {
  const keys = new Set<string>();
  for (const m of MODELS) {
    expect(m.sourceUrl).toMatch(/^https:\/\//);
    expect(m.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(m.inputPerM).toBeGreaterThan(0);
    expect(m.outputPerM).toBeGreaterThan(0);
    expect(m.cacheWritePerM).toBeGreaterThanOrEqual(m.inputPerM);
    if (m.cacheReadPerM !== null) expect(m.cacheReadPerM).toBeLessThan(m.inputPerM);
    if (m.batchInputPerM !== null) expect(m.batchInputPerM).toBeLessThan(m.inputPerM);
    if (m.batchOutputPerM !== null) expect(m.batchOutputPerM).toBeLessThan(m.outputPerM);
    expect(m.minCacheTokens).toBeGreaterThanOrEqual(0);
    expect(m.contextTokens).toBeGreaterThanOrEqual(100_000);
    if (m.longPrompt) {
      expect(m.longPrompt.over).toBeLessThan(m.contextTokens);
      expect(m.longPrompt.input).toBeGreaterThan(1);
      expect(m.longPrompt.output).toBeGreaterThan(1);
    }
    const key = `${m.provider}/${m.id}`;
    expect(keys.has(key), `duplicate ${key}`).toBe(false);
    keys.add(key);
  }

  const providers = new Set(MODELS.map((m) => m.provider));
  expect(providers.size).toBeGreaterThanOrEqual(6);
  for (const p of providers) {
    const tiers = MODELS.filter((m) => m.provider === p).map((m) => m.tier);
    expect(tiers, p).toContain('flagship');
    expect(tiers, p).toContain('small');
  }
});
