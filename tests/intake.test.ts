import { describe, expect, it } from 'vitest';
import { INTAKE_JSON_SCHEMA, parseIntake } from '../lib/intake';
import { MODELS } from '../lib/pricing';
import { WorkloadSchema } from '../lib/schema';

// A reply Gemini could give for the brief's example description.
const briefExample = {
  lines: [
    {
      label: 'Support bot', model: 'openai/gpt-6.3-astra', requestsPerMonth: 40000, inputTokens: 1000, outputTokens: 300,
      taskType: 'chat', quality: 'good_enough', prefixShare: 0.7, deferrableShare: 0,
      inferred: ['model', 'inputTokens', 'outputTokens', 'quality', 'prefixShare', 'deferrableShare'],
    },
    {
      label: 'Nightly ticket tagging', model: 'openai/gpt-6.3-astra', requestsPerMonth: 200000, inputTokens: 300, outputTokens: 20,
      taskType: 'classification', quality: 'good_enough', prefixShare: 0, deferrableShare: 1,
      inferred: ['model', 'inputTokens', 'outputTokens', 'quality', 'prefixShare', 'deferrableShare'],
    },
  ],
  note: 'Assumed both jobs run on the GPT-4-class flagship.',
};
const ids = (i: number) => `ai-${i + 1}`;
const withLine = (patch: Record<string, unknown>) =>
  JSON.stringify({ lines: [{ ...briefExample.lines[0], ...patch }] });

describe('parseIntake: validating LLM output', () => {
  it('turns a valid reply into form lines that pass the calculate schema, keeping what was inferred', () => {
    const r = parseIntake(JSON.stringify(briefExample), ids);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lines.map((l) => l.id)).toEqual(['ai-1', 'ai-2']);
    expect(WorkloadSchema.safeParse({ lines: r.lines }).success).toBe(true);
    expect(r.lines[1]).not.toHaveProperty('inferred'); // LLM-only fields never reach the engine
    expect(r.inferred['ai-2']).toContain('deferrableShare');
    expect(r.labels['ai-1']).toBe('Support bot');
  });

  it('marks values the description never states, even when the model forgets to', () => {
    const guesses = (text: string) => {
      const r = parseIntake(withLine({ inferred: [] }), ids, text);
      return r.ok ? r.inferred['ai-1'] : r.reason;
    };
    expect(guesses('Support bot on GPT-4-class models, long system prompt')).toEqual(['model', 'prefixShare', 'quality']);
    expect(guesses('Support bot on gpt 6.3 astra, 70% of the prompt repeats, best quality')).toEqual([]);
  });

  it('rejects a model that is not in the price list', () => {
    expect(parseIntake(withLine({ model: 'openai/gpt-4' }))).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects a share given as a percent instead of 0–1', () => {
    expect(parseIntake(withLine({ prefixShare: 70 }))).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects non-JSON, truncated JSON and missing fields', () => {
    expect(parseIntake('Sure! Here is your JSON:')).toEqual({ ok: false, reason: 'invalid' });
    expect(parseIntake(JSON.stringify(briefExample).slice(0, 120))).toEqual({ ok: false, reason: 'invalid' });
    expect(parseIntake(withLine({ requestsPerMonth: undefined }))).toEqual({ ok: false, reason: 'invalid' });
  });

  it('reports "empty" when the description had no workload', () => {
    expect(parseIntake('{"lines":[]}')).toEqual({ ok: false, reason: 'empty' });
  });

  it('trims an over-long label instead of failing (Gemini ignores maxLength)', () => {
    const r = parseIntake(withLine({ label: 'x'.repeat(500) }), ids);
    expect(r.ok && r.labels['ai-1']).toHaveLength(60);
  });

  it('offers Gemini exactly the models the engine prices', () => {
    const items = (INTAKE_JSON_SCHEMA as { properties: { lines: { items: { properties: { model: { enum: string[] } } } } } })
      .properties.lines.items.properties.model.enum;
    expect(items).toEqual(MODELS.map((m) => `${m.provider}/${m.id}`));
  });
});
