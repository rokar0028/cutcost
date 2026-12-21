import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import ReportView, { bandFor } from '../app/r/[id]/report-view';
import { calculateReport } from '../lib/engine';
import type { WorkloadLine } from '../lib/engine-types';

const captionBot: WorkloadLine = {
  id: 'a', model: 'anthropic/claude-opus-5-5', requestsPerMonth: 100_000, inputTokens: 1000, outputTokens: 500,
  taskType: 'chat', quality: 'frontier', prefixShare: 0.8, deferrableShare: 0.5,
};
// Already on the cheapest model, nothing cacheable or deferrable: only the committed discount saves anything.
const lean: WorkloadLine = {
  id: 'b', model: 'mistral/ministral-3-3b-25-12', requestsPerMonth: 10_000_000, inputTokens: 1000, outputTokens: 500,
  taskType: 'classification', quality: 'cheapest', prefixShare: 0, deferrableShare: 0,
};

describe('ReportView', () => {
  it('renders the headline numbers and every line reason', () => {
    const report = calculateReport([captionBot, { ...lean, id: 'c', requestsPerMonth: 1000 }]);
    const html = renderToString(<ReportView id="abcdefghijkl" report={report} pricesCheckedAt="2026-12-17" />);
    expect(html).toContain('$1,400');
    expect(html).toContain('$698');
    expect(html).toContain('$8,425'); // $8,424.40 from line 1 + $0.36 from line 2
    for (const l of report.lines) expect(html).toContain(l.reason.replace(/'/g, '&#x27;'));
    expect(html).toContain('2026-12-17');
  });

  it('shows Meterline prominently above $1,000/month savings', () => {
    const report = calculateReport([{ ...captionBot, requestsPerMonth: 1_000_000 }]);
    expect(bandFor(report)).toBe('high');
    expect(renderToString(<ReportView id="abcdefghijkl" report={report} pricesCheckedAt="2026-12-17" />)).toContain('Capture more of this with Meterline');
  });

  it('offers a call only above $1,000/month, and asks only for an email when the setup is lean', () => {
    const html = (l: WorkloadLine) => renderToString(<ReportView id="abcdefghijkl" report={calculateReport([l])} pricesCheckedAt="2026-12-17" />);
    expect(html({ ...captionBot, requestsPerMonth: 1_000_000 })).toContain('name="wantsCall"');
    expect(html(captionBot)).toContain('name="company"');
    expect(html(captionBot)).not.toContain('name="wantsCall"');
    expect(html(lean)).toContain('name="email"');
    expect(html(lean)).not.toContain('name="company"');
  });

  it('uses the middle message between $50 and $1,000/month, and names where most of it comes from', () => {
    const selfServe = calculateReport([captionBot]); // $702/month, $527 of it from batch and caching
    expect(bandFor(selfServe)).toBe('mid');
    expect(renderToString(<ReportView id="abcdefghijkl" report={selfServe} pricesCheckedAt="2026-12-17" />)).toContain('comes from the changes below');

    // $91/month, $64.75 of it from the committed discount: the copy must not claim the visitor can make most of it
    const mostlyCommitted = calculateReport([{ ...captionBot, model: 'openai/gpt-6.2-sol', taskType: 'code', requestsPerMonth: 50000, prefixShare: 0, deferrableShare: 0.15 }]);
    expect(bandFor(mostlyCommitted)).toBe('mid');
    const html = renderToString(<ReportView id="abcdefghijkl" report={mostlyCommitted} pricesCheckedAt="2026-12-17" />);
    expect(html).toMatch(/\$64\.75<!-- --> a month of it is Meterline/);
    expect(html).not.toContain('Most of it');
  });

  it('says so honestly when savings are small or the setup is already lean', () => {
    const zero = calculateReport([{ ...lean, requestsPerMonth: 0 }]);
    const zeroHtml = renderToString(<ReportView id="abcdefghijkl" report={zero} pricesCheckedAt="2026-12-17" />);
    expect(zeroHtml).toContain('We found nothing to cut');
    expect(zeroHtml).not.toContain('We found <!-- -->$0');
    expect(bandFor(calculateReport([{ ...captionBot, requestsPerMonth: 1000 }]))).toBe('low'); // under $50
    const leanReport = calculateReport([lean]); // $1,500/month, $300 saved only by the committed discount
    expect(leanReport.currentMonthly).toBeCloseTo(1500, 6);
    expect(bandFor(leanReport)).toBe('low');
    expect(renderToString(<ReportView id="abcdefghijkl" report={leanReport} pricesCheckedAt="2026-12-17" />)).toContain('<h1 class="mt-3 font-display text-3xl font-semibold sm:text-5xl">Your setup is already lean</h1>');
    expect(renderToString(<ReportView id="abcdefghijkl" report={leanReport} pricesCheckedAt="2026-12-17" />)).toContain('Tell me when prices drop for my stack');
  });
});
