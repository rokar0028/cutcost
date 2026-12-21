import { describe, expect, it } from 'vitest';
import { LeadSchema } from '../lib/schema';

const lead = { reportId: 'abcdefghijkl', kind: 'report', email: 'a@b.co', ownEmail: true };

describe('LeadSchema', () => {
  it('needs only an email, a kind and a report', () => {
    expect(LeadSchema.parse(lead)).toMatchObject({ email: 'a@b.co', wantsCall: false });
  });

  it('derives the band from an exact amount, at each edge', () => {
    const band = (spendUsd: number) => LeadSchema.parse({ ...lead, spendBand: 'not_sure', spendUsd }).spendBand;
    expect([0, 999, 1000, 9999, 10_000, 50_000, 50_001].map(band)).toEqual(['lt_1k', 'lt_1k', '1k_10k', '1k_10k', '10k_50k', '10k_50k', 'gt_50k']);
  });

  it('keeps typed role text only for "Other"', () => {
    expect(LeadSchema.parse({ ...lead, role: 'other', roleOther: 'CTO' }).roleOther).toBe('CTO');
    expect(LeadSchema.parse({ ...lead, role: 'founder', roleOther: 'CTO' }).roleOther).toBeUndefined();
  });

  it.each([
    { email: 'nope' }, { reportId: '../etc' }, { company: 'x'.repeat(101) }, { role: 'king' },
    { roleOther: 'x'.repeat(61) }, { spendBand: 'lots' }, { spendUsd: -1 }, { spendUsd: 2e9 },
  ])('rejects %o', (bad) => {
    expect(LeadSchema.safeParse({ ...lead, ...bad }).success).toBe(false);
  });
});
