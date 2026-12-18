import { describe, expect, it } from 'vitest';
import type { WorkloadLine } from '../lib/engine-types';
import { MAX_LINES, WorkloadSchema } from '../lib/schema';

const line: WorkloadLine = {
  id: 'a', model: 'anthropic/claude-opus-5-5', requestsPerMonth: 100_000, inputTokens: 1000, outputTokens: 500,
  taskType: 'chat', quality: 'good_enough', prefixShare: 0.8, deferrableShare: 0.5,
};
const ok = (lines: unknown[]) => WorkloadSchema.safeParse({ lines }).success;

describe('WorkloadSchema', () => {
  it('accepts a valid line, with or without a routing override', () => {
    expect(ok([line])).toBe(true);
    expect(ok([{ ...line, routingShare: 0.3 }])).toBe(true);
  });
  it('rejects an unknown model', () => expect(ok([{ ...line, model: 'openai/gpt-4' }])).toBe(false));
  it('rejects a share above 100%', () => expect(ok([{ ...line, prefixShare: 1.2 }])).toBe(false));
  it('rejects negative or non-numeric tokens', () => {
    expect(ok([{ ...line, inputTokens: -1 }])).toBe(false);
    expect(ok([{ ...line, outputTokens: '500' }])).toBe(false);
    expect(ok([{ ...line, requestsPerMonth: Infinity }])).toBe(false);
    expect(WorkloadSchema.safeParse({ lines: [{ ...line, inputTokens: NaN }] }).error?.issues[0].message).toBe('Enter a number');
  });
  it('rejects zero lines', () => expect(ok([])).toBe(false));
  it(`rejects more than ${MAX_LINES} lines`, () => {
    expect(ok(Array.from({ length: MAX_LINES }, () => line))).toBe(true);
    expect(ok(Array.from({ length: MAX_LINES + 1 }, () => line))).toBe(false);
  });
});
