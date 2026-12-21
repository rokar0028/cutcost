import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import ReportView from '../app/r/[id]/report-view';
import { calculateReport, contextOverflows } from '../lib/engine';
import type { WorkloadLine } from '../lib/engine-types';
import { parseIntake } from '../lib/intake';
import robots from '../app/robots';

const flat = (html: string) => html.replaceAll('<!-- -->', ''); // React separates adjacent text nodes with comments
const line: WorkloadLine = {
  id: 'a', model: 'groq/openai/gpt-oss-120b', requestsPerMonth: 1000, inputTokens: 200_000, outputTokens: 10_000,
  taskType: 'chat', quality: 'good_enough', prefixShare: 0, deferrableShare: 0,
};

describe('context overflow warning', () => {
  it('flags only the line whose current model cannot hold one request', () => {
    const fine = { ...line, id: 'b', inputTokens: 1000, outputTokens: 300 };
    expect(contextOverflows([line, fine])).toEqual([
      { lineId: 'a', model: 'groq/openai/gpt-oss-120b', tokens: 210_000, limit: 131_072 },
    ]);
  });

  it('is shown on the report, naming the workload, and absent when everything fits', () => {
    const report = calculateReport([line]);
    const html = flat(renderToString(<ReportView id="abcdefghijkl" report={report} pricesCheckedAt="2026-12-21" lines={[line]} />));
    expect(html).toContain('Check workload 1');
    expect(html).toContain('210,000 tokens');
    const ok = flat(renderToString(<ReportView id="abcdefghijkl" report={report} pricesCheckedAt="2026-12-21" lines={[{ ...line, inputTokens: 1000 }]} />));
    expect(ok).not.toContain('Check workload');
  });
});

describe('unlisted or self-hosted models', () => {
  const reply = (extra: object) => JSON.stringify({
    lines: [{
      label: 'Support email', model: 'openai/gpt-6.2-sol', requestsPerMonth: 5_000_000, inputTokens: 1000, outputTokens: 300,
      taskType: 'chat', quality: 'good_enough', prefixShare: 0, deferrableShare: 0, inferred: ['model'], ...extra,
    }],
  });

  it('tells the user the price is a stand-in, in words the code writes', () => {
    const r = parseIntake(reply({ unlistedModel: 'Llama 3 70B (self-hosted)' }), () => 'x');
    expect(r.ok && r.note).toContain('We don\'t price Llama 3 70B (self-hosted) (we used GPT-6.2 Sol)');
    expect(r.ok && r.note).toContain('not your real bill');
    expect(r.ok && r.lines[0]).not.toHaveProperty('unlistedModel');
  });

  it('adds nothing when the model is listed, and keeps the model\'s own note', () => {
    const r = parseIntake(reply({}), () => 'x');
    expect(r.ok && r.note).toBeUndefined();
    const withNote = parseIntake(JSON.stringify({ ...JSON.parse(reply({})), note: 'Converted per day to per month.' }), () => 'x');
    expect(withNote.ok && withNote.note).toBe('Converted per day to per month.');
  });
});

describe('robots.txt', () => {
  it('keeps reports and the API out of search results', () => {
    const r = robots();
    expect(r.rules).toMatchObject({ userAgent: '*', disallow: ['/r/', '/api/'] });
  });
});

describe('proxy: a missing report answers 404 before the page streams', () => {
  it('rewrites to a missing path for an unknown id, passes a known one, and fails open on a database error', async () => {
    const exists = vi.fn();
    vi.doMock('../lib/db', () => ({ reportExists: exists }));
    const { proxy } = await import('../proxy');
    const { NextRequest } = await import('next/server');
    const call = () => proxy(new NextRequest('http://localhost/r/AAAAAAAAAAAA'));

    exists.mockResolvedValueOnce(false);
    expect((await call()).headers.get('x-middleware-rewrite')).toContain('/report-not-found');
    exists.mockResolvedValueOnce(true);
    expect((await call()).headers.get('x-middleware-rewrite')).toBeNull();
    exists.mockRejectedValueOnce(new Error('db down'));
    expect((await call()).headers.get('x-middleware-rewrite')).toBeNull();
  });
});

describe('report page: routing alternative', () => {
  it('says what keeping the model and routing would cost', () => {
    const line: WorkloadLine = {
      id: 'a', model: 'anthropic/claude-opus-5-5', requestsPerMonth: 200_000, inputTokens: 1500, outputTokens: 400,
      taskType: 'chat', quality: 'good_enough', prefixShare: 0, deferrableShare: 0.5,
    };
    const html = flat(renderToString(<ReportView id="abcdefghijkl" report={calculateReport([line])} pricesCheckedAt="2026-12-21" />));
    expect(html).toMatch(/keep Claude Opus 5\.5 for hard requests/);
    expect(html).toMatch(/routing the easy 60% to Claude Haiku 5\.5 would cost/);
  });
});
