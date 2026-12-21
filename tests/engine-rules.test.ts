import { describe, expect, test } from 'vitest';
import { calculateLine } from '../lib/engine';
import { MODELS } from '../lib/pricing';
import type { WorkloadLine } from '../lib/engine-types';

// Every expected number below was worked out by hand from the prices in lib/pricing.ts.
const base: WorkloadLine = {
  id: 'r', model: 'anthropic/claude-opus-5-5', requestsPerMonth: 100_000, inputTokens: 1000, outputTokens: 500,
  taskType: 'chat', quality: 'frontier', prefixShare: 0, deferrableShare: 0,
};

describe('provider rules in the cost engine', () => {
  test('Gemini does not stack batch with caching, and a prefix under its 4,096-token minimum is not cached', () => {
    // Carbon, 5,000 in / 200 out, 50% prefix = 2,500 tokens (< 4,096): no caching at all.
    // 100k × (5000×$4 + 200×$20)/1e6 = $2,400. Half batched at $2/$10: 50k × 12,000 µ$ = $600 + 50k × 24,000 µ$ = $1,200.
    const r = calculateLine({ ...base, model: 'google/gemini-4-carbon', inputTokens: 5000, outputTokens: 200, prefixShare: 0.5, deferrableShare: 0.5 });
    expect(r.cost.current).toBeCloseTo(2400, 6);
    expect(r.cost.afterBatch).toBeCloseTo(1800, 6);
    expect(r.cost.afterCaching).toBeCloseTo(1800, 6);
    expect(r.savings.batch).toBeCloseTo(600, 6);
    expect(r.savings.caching).toBe(0);
    expect(r.cost.final).toBeCloseTo(1440, 6);
    expect(r.savings.committed).toBeCloseTo(360, 6);
  });

  test('DeepSeek has no batch API, so deferrable traffic saves nothing there; caching is priced at its own rates', () => {
    // V4 Pro $1.32 in / $3.96 out: 100k × (1000×1.32 + 500×3.96) = $330. All deferrable, still $330 after batch.
    // Caching 800-token prefix: 8,760 writes × 1,320 + 91,240 × 299.2 + 100k × 500 × 3.96 = $236.862208.
    const r = calculateLine({ ...base, model: 'deepseek/deepseek-v4-pro', prefixShare: 0.8, deferrableShare: 1 });
    expect(r.cost.current).toBeCloseTo(330, 6);
    expect(r.cost.afterBatch).toBeCloseTo(330, 6);
    expect(r.savings.batch).toBe(0);
    expect(r.cost.afterCaching).toBeCloseTo(236.862208, 6);
    expect(r.savings.caching).toBeCloseTo(93.137792, 6);
  });

  test('a routing share set by the visitor replaces the task default, and 0 turns routing off', () => {
    // GPT-OSS 120B: 10k × (1000×0.33 + 500×0.71) = $6.85. Small model 20B: 10k × (1000×0.17 + 500×0.36) = $3.50.
    // 50% routed: 0.5 × 6.85 + 0.5 × 3.50 = $5.175.
    const line = { ...base, model: 'groq/openai/gpt-oss-120b', quality: 'good_enough' as const, requestsPerMonth: 10_000 };
    const half = calculateLine({ ...line, routingShare: 0.5 });
    expect(half.change).toEqual({ kind: 'routing', small: 'groq/openai/gpt-oss-20b', share: 0.5 });
    expect(half.cost.afterModel).toBeCloseTo(5.175, 6);
    expect(half.savings.routing).toBeCloseTo(1.675, 6);
    expect(calculateLine({ ...line, routingShare: 0 }).change).toEqual({ kind: 'none' });
  });

  test('a frontier line is never moved to another model, however cheap one is', () => {
    const r = calculateLine({ ...base, requestsPerMonth: 1_000_000 });
    expect(r.change).toEqual({ kind: 'none' });
    expect(r.savings.downgrade + r.savings.routing).toBe(0);
  });

  test('shows at most 3 options, cheapest first, and always lists models that meet the quality need', () => {
    const r = calculateLine({ ...base, model: 'openai/gpt-6.3-astra', quality: 'good_enough' });
    expect(r.options.length).toBeLessThanOrEqual(3);
    const costs = r.options.map((o) => o.monthlyCost);
    expect(costs).toEqual([...costs].sort((a, b) => a - b));
    for (const o of r.options) expect(o.tier === 'good_enough' || o.tier === 'frontier').toBe(true);
  });

  test('the committed discount is exactly 20% of what is left after the other levers', () => {
    const r = calculateLine({ ...base, prefixShare: 0.8, deferrableShare: 0.5 });
    expect(r.savings.committed).toBeCloseTo(r.cost.afterCaching * 0.2, 9);
    expect(r.cost.final).toBeCloseTo(r.cost.afterCaching * 0.8, 9);
  });

  test('a prompt above the context limit is refused as an option for models that cannot hold it', () => {
    // 300k + 500 tokens exceed Mistral Small 4's 256k window but fit Claude Sonnet 5.5.
    const r = calculateLine({ ...base, model: 'anthropic/claude-sonnet-5-5', quality: 'good_enough', inputTokens: 300_000, requestsPerMonth: 1000 });
    for (const o of r.options) expect(o.model).not.toMatch(/mistral-small|ministral|gpt-oss/);
  });
});

describe('recommendation matches the options table', () => {
  test('never recommends a model while a cheaper one sits in its own table', () => {
    const tasks = ['chat', 'classification', 'summarisation', 'code', 'rag', 'agentic'] as const;
    const quals = ['good_enough', 'cheapest'] as const;
    let seed = 7;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let i = 0; i < 3000; i++) {
      const m = MODELS[Math.floor(rnd() * MODELS.length)];
      const line = {
        id: 'x', model: `${m.provider}/${m.id}`, requestsPerMonth: Math.ceil(rnd() * 1e7),
        inputTokens: Math.ceil(rnd() * 3000), outputTokens: Math.ceil(rnd() * 1500),
        taskType: tasks[Math.floor(rnd() * 6)], quality: quals[Math.floor(rnd() * 2)],
        prefixShare: Math.round(rnd() * 10) / 10, deferrableShare: Math.round(rnd() * 10) / 10,
      } as WorkloadLine;
      const r = calculateLine(line);
      expect(r.cost.afterCaching).toBeLessThanOrEqual(r.cost.current + 1e-9);
      if (r.change.kind === 'routing') continue; // routing mixes two models, so it has no single table row
      const cheapest = Math.min(...r.options.map((o) => o.monthlyCost));
      expect(r.cost.afterCaching).toBeLessThanOrEqual(cheapest + 1e-6);
    }
  });
});

describe('routing alternative', () => {
  const demo: WorkloadLine = { ...base, requestsPerMonth: 200_000, inputTokens: 1500, outputTokens: 400, quality: 'good_enough', deferrableShare: 0.5 };

  test('is shown, and costs more, when a full model switch wins', () => {
    const r = calculateLine(demo);
    expect(r.change.kind).toBe('downgrade');
    expect(r.routingAlternative).toMatchObject({ small: 'anthropic/claude-haiku-5-5', share: 0.6 });
    expect(r.routingAlternative!.monthlyCost).toBeGreaterThan(r.cost.afterCaching);
  });

  test('is left out when routing is the pick, and when the need is frontier', () => {
    expect(calculateLine({ ...demo, quality: 'frontier' }).routingAlternative).toBeUndefined();
    for (const line of [{ ...demo, taskType: 'code' as const }, { ...demo, model: 'openai/gpt-6.2-sol' }]) {
      const r = calculateLine(line);
      if (r.change.kind === 'routing') expect(r.routingAlternative).toBeUndefined();
    }
  });
});
