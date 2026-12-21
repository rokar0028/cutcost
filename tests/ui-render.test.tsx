import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import Home from '../app/page';
import IntakeBox from '../app/intake-box';
import NotFound from '../app/not-found';
import { LineCard } from '../app/workload-form';
import LeadForm from '../app/r/[id]/lead-form';
import type { WorkloadLine } from '../lib/engine-types';
import { MODELS, PROVIDER_NAMES } from '../lib/pricing';
import { LIMITS, SPEND_BANDS } from '../lib/schema';

const line: WorkloadLine = {
  id: 'a', model: 'anthropic/claude-opus-5-5', requestsPerMonth: 100_000, inputTokens: 1000, outputTokens: 500,
  taskType: 'chat', quality: 'good_enough', prefixShare: 0.8, deferrableShare: 0.5,
};
const card = (over: Partial<Parameters<typeof LineCard>[0]> = {}, l: Partial<WorkloadLine> = {}) =>
  unescape(renderToString(
    <LineCard line={{ ...line, ...l }} index={0} errors={{}} canRemove={false} onChange={() => {}} onRemove={() => {}} {...over} />,
  ));
// React puts <!-- --> between adjacent text pieces; entities are decoded so assertions read like the page.
const unescape = (h: string) => h.replace(/<!-- -->/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

describe('home page', () => {
  it('states the real number of models and providers, so the copy cannot go stale', () => {
    const html = unescape(renderToString(<Home />));
    const providers = new Set(MODELS.map((m) => m.provider)).size;
    expect(html).toContain(`${MODELS.length} models from ${providers} providers`);
    expect(html).toContain('Cut your LLM bill. Keep your quality.');
  });
});

describe('workload card', () => {
  it('shows every field the engine needs, with percentages as 0 to 100', () => {
    const html = card();
    for (const label of ['Current model', 'Task type', 'Quality requirement', 'Requests per month', 'Avg input tokens per request',
      'Avg output tokens per request', 'Repeated prefix (% of input)', 'Can wait up to 24 h (% of requests)']) {
      expect(html).toContain(label);
    }
    expect(html).toContain('value="80"'); // 0.8 shown as 80
    expect(html).toContain('value="50"');
    expect(html).toContain('value="100000"');
  });

  it('lists every model, grouped by its provider, with the current one selected', () => {
    const html = card();
    for (const name of Object.values(PROVIDER_NAMES)) expect(html).toContain(`label="${name}"`);
    for (const m of MODELS) expect(html).toContain(m.name);
    expect(html).toMatch(/<option value="anthropic\/claude-opus-5-5" selected="">/);
  });

  it('marks only the fields the AI guessed, in the label text', () => {
    const html = card({ guess: { label: 'Support bot', fields: ['model', 'prefixShare'] } });
    expect(html.match(/AI guess/g)).toHaveLength(2);
    expect(html).toContain('Workload 1: Support bot');
    expect(card()).not.toContain('AI guess');
  });

  it('shows the routing slider with the task default, and hides it for a frontier line', () => {
    const html = card({}, { taskType: 'classification' });
    expect(html).toContain('type="range"');
    expect(html).toContain('>70%<'); // classification default
    expect(html).toContain('default 70%');
    expect(card({}, { quality: 'frontier' })).not.toContain('type="range"');
  });

  it('uses the visitor\'s routing share instead of the default when one is set', () => {
    expect(card({}, { routingShare: 0.25 })).toContain('>25%<');
  });

  it('shows a field error next to its field and marks the field invalid', () => {
    const html = card({ errors: { 'lines.0.requestsPerMonth': 'Must be 0 or more' } });
    expect(html).toContain('Must be 0 or more');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="l0-requestsPerMonth-error"');
  });

  it('offers Remove only when there is more than one workload', () => {
    expect(card({ canRemove: true })).toContain('aria-label="Remove workload 1"');
    expect(card({ canRemove: false })).not.toContain('Remove workload');
  });

  it('leaves a number field empty, not "NaN", when it has no value yet', () => {
    const html = card({}, { requestsPerMonth: NaN });
    expect(html).not.toContain('NaN');
  });
});

describe('plain-English box', () => {
  it('caps the text at the server limit, shows the count, and says where the text goes', () => {
    const html = unescape(renderToString(<IntakeBox onFilled={() => {}} />));
    expect(html).toContain(`maxLength="${LIMITS.maxInputChars}"`);
    expect(html).toContain('0 / 2,000 characters');
    expect(html).toContain('Gemini');
    expect(html).toContain('Don’t include names, emails or secrets.');
    expect(html).toContain('Fill the form for me');
  });
});

describe('lead form', () => {
  const form = (props: Partial<Parameters<typeof LeadForm>[0]>) =>
    unescape(renderToString(<LeadForm reportId="abcdefghijkl" kind="report" label="Email me this report" {...props} />));

  it('asks for an email, and for company, role and spend only when emailing the report', () => {
    const html = form({});
    expect(html).toContain('name="email"');
    expect(html).toContain('type="email"');
    expect(html).toContain('name="company"');
    expect(html).toContain('name="role"');
    for (const band of Object.values(SPEND_BANDS)) expect(html).toContain(band);
    expect(html).toContain('Enter exact amount');
  });

  it('asks only for an email on the price-drop signup', () => {
    const html = form({ kind: 'price_alert', label: 'Tell me when prices drop for my stack' });
    expect(html).toContain('name="email"');
    for (const f of ['name="company"', 'name="role"', 'name="spend"']) expect(html).not.toContain(f);
    expect(html).toContain('We save your email only for price updates.');
  });

  it('offers the call checkbox only when asked to', () => {
    expect(form({ offerCall: true })).toContain('name="wantsCall"');
    expect(form({})).not.toContain('name="wantsCall"');
  });

  it('states the retention period and how to have details deleted', () => {
    const html = form({});
    expect(html).toContain('Kept for up to 12 months');
    expect(html).toContain('mailto:');
  });
});

describe('404 page', () => {
  it('tells the visitor what happened and links home', () => {
    const html = unescape(renderToString(<NotFound />));
    expect(html).toContain('We can’t find that page');
    expect(html).toContain('href="/"');
  });
});
