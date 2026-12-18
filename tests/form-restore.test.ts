import { afterEach, describe, expect, it, vi } from 'vitest';
import { restore } from '../app/workload-form';

const KEY = 'cutcost.workload.v1';
function withStorage(value: string | null) {
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === KEY ? value : null) });
}

describe('restore() saved form state', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts with the example line when nothing is saved or the JSON is corrupt', () => {
    withStorage(null);
    expect(restore()).toHaveLength(1);
    withStorage('{not json');
    expect(restore()[0].model).toBe('anthropic/claude-opus-5-5');
  });

  it('keeps a valid saved workload exactly', () => {
    const saved = [{
      id: 'a', model: 'openai/gpt-6.2-sol', requestsPerMonth: 40000, inputTokens: 2000, outputTokens: 300,
      taskType: 'code', quality: 'cheapest', prefixShare: 0.25, deferrableShare: 0.1, routingShare: 0.4,
    }];
    withStorage(JSON.stringify(saved));
    expect(restore()).toEqual(saved);
  });

  it('turns empty or missing numbers into empty fields and bad enums into defaults', () => {
    withStorage(JSON.stringify([{ model: 'openai/gpt-4', requestsPerMonth: null, taskType: 'poetry', quality: 'best' }]));
    const [line] = restore();
    expect(line.id).toBe('line-1');
    expect(line.model).toBe('openai/gpt-6.2-sol');
    expect(line.requestsPerMonth).toBeNaN();
    expect(line.prefixShare).toBeNaN();
    expect(line.taskType).toBe('chat');
    expect(line.quality).toBe('good_enough');
    expect(line.routingShare).toBeUndefined();
  });

  it('ignores a saved list that is empty or too long', () => {
    withStorage('[]');
    expect(restore()).toHaveLength(1);
    withStorage(JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ id: String(i) }))));
    expect(restore()[0].id).toBe('line-1');
  });
});
