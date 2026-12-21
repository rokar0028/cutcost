import { describe, expect, test } from 'vitest';
import { bandFor, headline, usd } from '../app/r/[id]/report-view';
import type { Report } from '../lib/engine-types';

const report = (current: number, optimised: number, committed = 0): Report => ({
  lines: [], currentMonthly: current, optimisedMonthly: optimised, annualSavings: (current - optimised) * 12,
  byLever: { downgrade: 0, routing: 0, batch: 0, caching: 0, committed },
});

describe('bandFor: which message a report gets', () => {
  test('over $1,000/month saved goes to Meterline; exactly $1,000 does not', () => {
    expect(bandFor(report(5000, 3999.99))).toBe('high');
    expect(bandFor(report(5000, 4000))).toBe('mid');
  });

  test('under $50/month saved is lean; exactly $50 is not', () => {
    expect(bandFor(report(1000, 950.01))).toBe('low');
    expect(bandFor(report(1000, 950))).toBe('mid');
  });

  test('under 5% saved before the committed discount is lean, even above $50', () => {
    expect(bandFor(report(10_000, 9000, 600))).toBe('low'); // $400 self-serve = 4%
    expect(bandFor(report(10_000, 9000, 500))).toBe('mid'); // $500 self-serve = exactly 5%
  });

  test('a report that costs more than it saves is lean', () => {
    expect(bandFor(report(100, 120))).toBe('low');
  });
});

describe('headline: the one sentence on the page, preview and share image', () => {
  test('says what was found, never more than the band allows', () => {
    expect(headline(report(100, 100))).toBe('No savings found');
    expect(headline(report(100, 110))).toBe('No savings found');
    expect(headline(report(1000, 960))).toBe('Your setup is already lean');
    expect(headline(report(5000, 4000))).toBe('You could save $12,000 a year');
  });
});

describe('usd', () => {
  test('shows cents under $100 and whole dollars above', () => {
    expect(usd(0)).toBe('$0.00');
    expect(usd(99.5)).toBe('$99.50');
    expect(usd(100.4)).toBe('$100');
    expect(usd(1234567.8)).toBe('$1,234,568');
  });
});
