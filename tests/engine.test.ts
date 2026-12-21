import { describe, expect, test } from 'vitest';
import { calculateLine, calculateReport } from '../lib/engine';
import type { WorkloadLine } from '../lib/engine-types';
import { MODELS } from '../lib/pricing';
import { TIERS } from '../lib/tiers';

// Expected numbers were worked out by hand from lib/pricing.ts prices (see PHASE3_PLAN.md, step 5).
const base: WorkloadLine = {
  id: 'l1',
  model: 'anthropic/claude-opus-5-5',
  requestsPerMonth: 10_000,
  inputTokens: 1000,
  outputTokens: 500,
  taskType: 'chat',
  quality: 'frontier',
  prefixShare: 0,
  deferrableShare: 0,
};

const sumSavings = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0);

describe('cost engine', () => {
  test('1. current cost from list prices; frontier line only gets the 20% committed discount', () => {
    const r = calculateLine(base);
    expect(r.cost.current).toBeCloseTo(140, 6);
    expect(r.change).toEqual({ kind: 'none' });
    expect(r.savings.committed).toBeCloseTo(28, 6);
    expect(r.cost.final).toBeCloseTo(112, 6);
  });

  test('2. frontier line keeps its model; batch then caching apply', () => {
    const r = calculateLine({ ...base, requestsPerMonth: 100_000, prefixShare: 0.8, deferrableShare: 0.5 });
    expect(r.change).toEqual({ kind: 'none' });
    expect(r.cost.current).toBeCloseTo(1400, 6);
    expect(r.cost.afterBatch).toBeCloseTo(1050, 6);
    expect(r.cost.afterCaching).toBeCloseTo(872.4576, 6);
    expect(r.cost.final).toBeCloseTo(697.96608, 6);
    expect(r.savings.downgrade).toBe(0);
    expect(r.savings.routing).toBe(0);
  });

  test('3. downgrade picks the cheapest model that meets the quality need', () => {
    const r = calculateLine({ ...base, quality: 'good_enough' });
    // Haiku 5.5 is cheaper but only "cheapest that works" for chat, so it must not be chosen.
    expect(r.change).toEqual({ kind: 'downgrade', to: 'groq/openai/gpt-oss-120b' });
    expect(r.cost.afterModel).toBeCloseTo(6.85, 6);
    expect(r.savings.downgrade).toBeCloseTo(133.15, 6);
    expect(r.savings.routing).toBe(0);
  });

  test('4. levers are not double-counted: caching is priced on the new model, and savings sum to the total', () => {
    // 2,000 input tokens, so the 1,600-token prefix is above Groq's 1,024-token cache minimum.
    const r = calculateLine({ ...base, inputTokens: 2000, quality: 'good_enough', requestsPerMonth: 100_000, prefixShare: 0.8, deferrableShare: 0.5 });
    expect(r.change).toEqual({ kind: 'downgrade', to: 'groq/openai/gpt-oss-120b' });
    expect(r.savings.downgrade).toBeCloseTo(1698.5, 6);
    expect(r.savings.batch).toBeCloseTo(25.375, 6);
    // Caching is priced on GPT-OSS 120B (which doesn't stack it with batch), not on Opus.
    expect(r.savings.caching).toBeCloseTo(10.88736, 6);
    expect(r.savings.committed).toBeCloseTo(13.047528, 6);
    expect(sumSavings(r.savings)).toBeCloseTo(r.cost.current - r.cost.final, 9);
    expect(r.cost.current - r.cost.final).toBeCloseTo(1747.809888, 6);
  });

  test('5. routing is used when no cheaper qualifying model exists', () => {
    const r = calculateLine({ ...base, model: 'groq/openai/gpt-oss-120b', quality: 'good_enough' });
    expect(r.change).toEqual({ kind: 'routing', small: 'groq/openai/gpt-oss-20b', share: 0.6 });
    expect(r.cost.afterModel).toBeCloseTo(4.84, 6);
    expect(r.savings.routing).toBeCloseTo(2.01, 6);
    expect(r.savings.downgrade).toBe(0);
  });

  test('6. a line already on the cheapest model gets no model change and no pricier option shown as savings', () => {
    const r = calculateLine({
      ...base, model: 'mistral/ministral-3-3b-25-12', taskType: 'classification', quality: 'cheapest', prefixShare: 0.8,
    });
    expect(r.change).toEqual({ kind: 'none' });
    expect(r.savings.caching).toBe(0); // no published cache price
    expect(r.cost.final).toBeCloseTo(1.2, 6);
    expect(r.options[0].model).toBe('mistral/ministral-3-3b-25-12');
    for (const o of r.options.slice(1)) {
      expect(o.monthlyCost).toBeGreaterThan(r.options[0].monthlyCost);
      expect(o.tradeOff).toMatch(/more$/);
    }
  });

  test('7. zero requests gives zero everywhere, no NaN', () => {
    const r = calculateLine({ ...base, requestsPerMonth: 0, quality: 'good_enough', prefixShare: 1, deferrableShare: 1 });
    for (const v of [...Object.values(r.cost), ...Object.values(r.savings)]) expect(v).toBe(0);
  });

  test('8. no caching saving when the repeated prefix is shorter than the provider minimum', () => {
    // Opus 5.5 caches from 512 tokens: 400 × 0.9 = 360 is too short, 600 × 0.9 = 540 is enough.
    const short = calculateLine({ ...base, requestsPerMonth: 1_000_000, inputTokens: 400, outputTokens: 50, prefixShare: 0.9 });
    expect(short.savings.caching).toBe(0);
    const long = calculateLine({ ...base, requestsPerMonth: 1_000_000, inputTokens: 600, outputTokens: 50, prefixShare: 0.9 });
    expect(long.savings.caching).toBeGreaterThan(0);
  });

  test('9. prompts over a provider\'s long-prompt threshold are priced at the higher rate, and models that cannot hold them are not offered', () => {
    // Haiku 5.5 over 100k tokens: $0.50 in / $2.50 out. 1,000 × (200,000 × 0.50 + 500 × 2.50) / 1e6 = 101.25
    const haiku = calculateLine({ ...base, model: 'anthropic/claude-haiku-5-5', taskType: 'summarisation', quality: 'cheapest', requestsPerMonth: 1000, inputTokens: 200_000 });
    expect(haiku.cost.current).toBeCloseTo(101.25, 6);
    // GPT-OSS 120B holds 131,072 tokens, so a 200k prompt can't be moved there.
    const opus = calculateLine({ ...base, quality: 'good_enough', requestsPerMonth: 1000, inputTokens: 200_000 });
    expect(JSON.stringify(opus)).not.toContain('gpt-oss');
    // OpenAI doubles input and charges 1.5× output above 272k: Sol 2×2 in, 10×1.5 out.
    const sol = calculateLine({ ...base, model: 'openai/gpt-6.2-sol', requestsPerMonth: 1000, inputTokens: 300_000 });
    expect(sol.cost.current).toBeCloseTo((1000 * (300_000 * 4 + 500 * 15)) / 1e6, 6);
  });

  test('10. batch is used only when it beats caching alone, so more deferrable traffic never raises the cost', () => {
    // Gemini doesn't stack batch with caching; with a 90% prefix, caching alone ($839.80) beats batch ($1,200).
    const gemini = { ...base, model: 'google/gemini-4-carbon', requestsPerMonth: 100_000, inputTokens: 5000, outputTokens: 200, prefixShare: 0.9 };
    const none = calculateLine({ ...gemini, deferrableShare: 0 });
    const all = calculateLine({ ...gemini, deferrableShare: 1 });
    expect(all.cost.afterCaching).toBeCloseTo(none.cost.afterCaching, 6);
    expect(all.savings.batch).toBe(0);
    expect(all.savings.caching).toBeCloseTo(none.savings.caching, 6);
  });

  test('11. a model already below the quality need is not routed to a smaller one', () => {
    // Mistral Small 4 is only "cheapest that works" for chat, so it doesn't meet "good enough".
    const r = calculateLine({ ...base, model: 'mistral/mistral-small-4-0-26-03', quality: 'good_enough' });
    expect(r.change).toEqual({ kind: 'none' });
    expect(r.reason).toContain('rated below your good-enough need');
  });

  test('report totals and annual savings add up across lines', () => {
    const report = calculateReport([base, { ...base, id: 'l2', quality: 'good_enough' }]);
    expect(report.currentMonthly).toBeCloseTo(280, 6);
    expect(report.optimisedMonthly).toBeCloseTo(112 + 5.48, 6);
    expect(report.annualSavings).toBeCloseTo((280 - 117.48) * 12, 6);
    expect(sumSavings(report.byLever)).toBeCloseTo(report.currentMonthly - report.optimisedMonthly, 9);
  });

  test('invalid input is refused', () => {
    expect(() => calculateLine({ ...base, model: 'nope/model' })).toThrow();
    expect(() => calculateLine({ ...base, prefixShare: 1.5 })).toThrow();
    expect(() => calculateLine({ ...base, requestsPerMonth: -1 })).toThrow();
  });
});

test('every priced model has a tier entry for every task type', () => {
  for (const task of Object.keys(TIERS) as (keyof typeof TIERS)[]) {
    for (const m of MODELS) expect(`${m.provider}/${m.id}` in TIERS[task], `${task}: ${m.id}`).toBe(true);
  }
});

test('reason never claims a model meets a quality need its tier is below', () => {
  const base = { id: 'x', requestsPerMonth: 100000, inputTokens: 1000, outputTokens: 500, prefixShare: 0, deferrableShare: 0 };
  // Ministral 3B is only "cheapest that works" for chat, so it does not meet "good enough".
  const low = calculateLine({ ...base, model: 'mistral/ministral-3-3b-25-12', taskType: 'chat', quality: 'good_enough' });
  expect(low.reason).toContain('rated below your good-enough need');
  // DeepSeek V4 Pro is not frontier for agentic.
  const notFrontier = calculateLine({ ...base, model: 'deepseek/deepseek-v4-pro', taskType: 'agentic', quality: 'frontier' });
  expect(notFrontier.reason).toContain('rated below your frontier need');
  // A model that does meet the need keeps the original wording.
  const ok = calculateLine({ ...base, model: 'anthropic/claude-opus-5-5', taskType: 'chat', quality: 'frontier' });
  expect(ok.reason).toBe('You asked to stay on a frontier model, so Claude Opus 5.5 stays.');
});
