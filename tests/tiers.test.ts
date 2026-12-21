import { describe, expect, test } from 'vitest';
import { MODELS } from '../lib/pricing';
import { RANK, tierOf, TIERS } from '../lib/tiers';

const key = (id: string) => MODELS.find((m) => m.id === id)!;
const k = (id: string) => `${key(id).provider}/${id}`;

describe('quality tiers (MODEL_TIERS.md)', () => {
  test('the three flagships of OpenAI, Anthropic and Google are frontier for every task', () => {
    for (const task of Object.keys(TIERS) as (keyof typeof TIERS)[]) {
      for (const id of ['gpt-6.3-astra', 'claude-opus-5-5', 'gemini-4-carbon']) expect(tierOf(task, k(id))).toBe('frontier');
    }
  });

  test('small models are not allowed at all for agentic work', () => {
    for (const id of ['gpt-6-luna', 'claude-haiku-5-5', 'gemini-2.5-flash-lite', 'ministral-3-3b-25-12', 'deepseek-flash']) {
      expect(tierOf('agentic', k(id))).toBeNull();
    }
    expect(tierOf('agentic', 'groq/openai/gpt-oss-20b')).toBeNull();
  });

  test('Haiku 5.5 is good enough for classification but only "cheapest that works" for chat', () => {
    expect(tierOf('classification', k('claude-haiku-5-5'))).toBe('good_enough');
    expect(tierOf('chat', k('claude-haiku-5-5'))).toBe('cheapest');
  });

  test('an unknown model has no tier, and the ranks run cheapest < good enough < frontier', () => {
    expect(tierOf('chat', 'nope/model')).toBeNull();
    expect(RANK.cheapest).toBeLessThan(RANK.good_enough);
    expect(RANK.good_enough).toBeLessThan(RANK.frontier);
  });
});
