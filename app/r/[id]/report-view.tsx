import Link from 'next/link';
import type { LeverSavings, LineResult, Quality, Report } from '../../../lib/engine-types';
import { COMMITTED_DISCOUNT, modelName } from '../../../lib/pricing';

export type Band = 'high' | 'mid' | 'low';

/** >$1,000/mo → Meterline; <$50/mo, or under 5% saved before the committed discount → honest "already lean". */
export function bandFor(r: Report): Band {
  const monthly = r.currentMonthly - r.optimisedMonthly;
  if (monthly > 1000) return 'high';
  const beforeCommitted = monthly - r.byLever.committed;
  if (monthly < 50 || beforeCommitted < 0.05 * r.currentMonthly) return 'low';
  return 'mid';
}

const usd = (v: number) =>
  v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 });
const TIER_LABEL: Record<Quality, string> = { frontier: 'Frontier', good_enough: 'Good enough', cheapest: 'Cheapest that works' };
const LEVERS: [keyof LeverSavings, string][] = [
  ['downgrade', 'Cheaper model'],
  ['routing', 'Routing easy requests'],
  ['batch', 'Batch pricing'],
  ['caching', 'Prompt caching'],
  ['committed', `Meterline committed (${COMMITTED_DISCOUNT * 100}%, assumption)`],
];

function changeText(l: LineResult): string {
  const c = l.change;
  if (c.kind === 'downgrade') return `Switch to ${modelName(c.to)}`;
  if (c.kind === 'routing') return `Route ${Math.round(c.share * 100)}% to ${modelName(c.small)}`;
  return `Keep ${modelName(l.currentModel)}`;
}

export default function ReportView({ report, pricesCheckedAt }: { report: Report; pricesCheckedAt: string }) {
  const monthly = report.currentMonthly - report.optimisedMonthly;
  const band = bandFor(report);
  const maxLever = Math.max(...LEVERS.map(([k]) => report.byLever[k]), 1e-9);

  return (
    <article className="flex flex-col gap-14">
      <header>
        <Link href="/" className="text-sm text-body underline hover:text-ink">← Edit workload</Link>
        <p className="mt-6 text-sm font-semibold uppercase tracking-widest text-saved">CutCost report</p>
        <h1 className="mt-3 font-display text-3xl font-semibold sm:text-5xl">
          {monthly <= 0 ? 'No savings found' : band === 'low' ? 'Your setup is already lean' : `You could save ${usd(report.annualSavings)} a year`}
        </h1>
        <dl className="mt-8 grid gap-4 sm:grid-cols-3">
          <Stat label="Today" value={usd(report.currentMonthly)} unit="per month" tone="text-today" />
          <Stat label="Optimised" value={usd(report.optimisedMonthly)} unit="per month" tone="text-saved" />
          <Stat label="Annual savings" value={usd(report.annualSavings)} unit="per year" tone="text-paper" dark />
        </dl>
      </header>

      <BandMessage band={band} monthly={monthly} committed={report.byLever.committed} />

      <section aria-labelledby="levers">
        <h2 id="levers" className="font-display text-2xl font-semibold">Where the savings come from</h2>
        <p className="mt-2 text-sm text-body">
          Applied in this order, each on what is left after the one before, so nothing is counted twice.
        </p>
        <ol className="mt-6 flex flex-col gap-3">
          {LEVERS.map(([k, label], i) => (
            <li key={k} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[16rem_1fr_6rem]">
              <span className="text-sm font-medium">{i + 1}. {label}</span>
              <span className="text-right text-sm font-semibold tabular-nums sm:order-last">{usd(report.byLever[k])}/mo</span>
              <span aria-hidden className="col-span-2 h-3 rounded-full bg-paper-2 sm:col-span-1">
                <span
                  className="block h-3 rounded-full bg-saved"
                  style={{ width: `${(report.byLever[k] / maxLever) * 100}%` }}
                />
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="lines" className="flex flex-col gap-6">
        <h2 id="lines" className="font-display text-2xl font-semibold">Per workload</h2>
        {report.lines.map((l, i) => (
          <LineBlock key={l.lineId} line={l} index={i} />
        ))}
      </section>

      <section aria-labelledby="assumptions" className="rounded-2xl bg-paper-2 p-6 text-sm text-body">
        <h2 id="assumptions" className="font-display text-lg font-semibold text-ink">Assumptions</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          <li>&ldquo;Today&rdquo; assumes you use no prompt caching and no batch pricing yet.</li>
          <li>Routing sends a share of easy requests to the same provider&rsquo;s small model; the share is an estimate per task type that you can change.</li>
          <li>Meterline&rsquo;s committed discount is a flat {COMMITTED_DISCOUNT * 100}% off list price, applied last.</li>
          <li>
            List prices checked {pricesCheckedAt}, from each provider&rsquo;s own pricing page (
            <a className="underline" href="https://github.com/rokar0028/cutcost/blob/main/PRICING_SOURCES.md">sources</a>).
          </li>
        </ul>
      </section>
    </article>
  );
}

function Stat({ label, value, unit, tone, dark }: { label: string; value: string; unit: string; tone: string; dark?: boolean }) {
  return (
    <div className={`rounded-2xl p-6 ${dark ? 'bg-ink' : 'border border-ink/10 bg-white'}`}>
      <dt className={`text-sm font-semibold uppercase tracking-wider ${dark ? 'text-accent' : 'text-body'}`}>{label}</dt>
      <dd className={`mt-2 font-display text-4xl font-semibold tabular-nums sm:text-5xl ${tone}`}>{value}</dd>
      <dd className={`text-sm ${dark ? 'text-paper/70' : 'text-body'}`}>{unit}</dd>
    </div>
  );
}

function BandMessage({ band, monthly, committed }: { band: Band; monthly: number; committed: number }) {
  const selfServe = monthly - committed;
  if (band === 'high') {
    return (
      <section aria-label="Meterline" className="rounded-2xl bg-ink p-6 text-paper sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent">Over {usd(1000)} a month on the table</p>
        <h2 className="mt-3 font-display text-2xl font-semibold sm:text-3xl">Capture more of this with Meterline</h2>
        <p className="mt-3 max-w-2xl text-paper/80">
          Meterline sells committed-use LLM capacity and runs a routing gateway, so the switches below don&rsquo;t mean
          rebuilding your stack. Leave your email to get this report and a call to talk it through.
        </p>
        <SaveCta dark />
      </section>
    );
  }
  if (band === 'low') {
    return (
      <section aria-label="Already lean" className="rounded-2xl border border-ink/10 bg-white p-6 sm:p-8">
        <h2 className="font-display text-2xl font-semibold">We won&rsquo;t invent savings</h2>
        <p className="mt-3 max-w-2xl text-body">
          {monthly > 0
            ? <>We found {usd(monthly)} a month, almost all of it from the committed discount or too small to chase.</>
            : <>We found nothing to cut: you&rsquo;re already on the cheapest model that fits, with no volume to discount.</>}{' '}
          Prices drop often, so we can tell you when one changes your numbers.
        </p>
        <ComingSoonForm label="Tell me when prices drop for my stack" />
      </section>
    );
  }
  return (
    <section aria-label="Save this report" className="rounded-2xl border border-ink/10 bg-white p-6 sm:p-8">
      <h2 className="font-display text-2xl font-semibold">{usd(monthly)} a month is worth taking</h2>
      <p className="mt-3 max-w-2xl text-body">
        {selfServe >= committed ? (
          <>
            Most of it, {usd(selfServe)} a month, comes from the changes below, which you can make yourself. The other{' '}
            {usd(committed)} is Meterline&rsquo;s committed discount.
          </>
        ) : (
          <>
            {usd(committed)} a month of it is Meterline&rsquo;s committed discount. The other {usd(selfServe)} comes from the
            changes below, which you can make yourself.
          </>
        )}
      </p>
      <SaveCta />
    </section>
  );
}

function SaveCta({ dark }: { dark?: boolean }) {
  return <ComingSoonForm label="Email me this report" dark={dark} />;
}

// shortcut: email capture is wired to the lead route in Phase 6 (rate limit + Resend); disabled until then.
function ComingSoonForm({ label, dark }: { label: string; dark?: boolean }) {
  return (
    <form className="mt-5 flex flex-wrap items-center gap-3" aria-describedby="soon">
      <label className="sr-only" htmlFor="save-email">Email</label>
      <input
        id="save-email"
        type="email"
        disabled
        placeholder="you@company.com"
        className={`w-64 rounded-lg border px-3 py-2.5 ${dark ? 'border-paper/30 bg-ink text-paper placeholder:text-paper/50' : 'border-ink/20 bg-paper'}`}
      />
      <button
        type="submit"
        disabled
        className={`rounded-full px-5 py-2.5 font-semibold opacity-60 ${dark ? 'bg-accent text-ink' : 'bg-ink text-paper'}`}
      >
        {label}
      </button>
      <span id="soon" className={`text-sm ${dark ? 'text-paper/70' : 'text-body'}`}>Coming soon</span>
    </form>
  );
}

function LineBlock({ line, index }: { line: LineResult; index: number }) {
  const saved = line.cost.current - line.cost.final;
  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
      <h3 className="font-display text-lg font-semibold">Workload {index + 1}: {modelName(line.currentModel)}</h3>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-lg">
        <span className="font-semibold tabular-nums text-today">{usd(line.cost.current)}/mo</span>
        <span aria-hidden>→</span>
        <span className="font-medium">{changeText(line)}</span>
        <span aria-hidden>→</span>
        <span className="font-semibold tabular-nums text-saved">save {usd(saved)}/mo</span>
      </p>
      <p className="mt-2 text-body">{line.reason}</p>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <caption className="mb-2 text-left">
            <span className="font-medium">Top 3 model options</span>{' '}
            <span className="text-body">
              Costs include batch and caching but not the committed discount. Trade-offs compare each model with{' '}
              {modelName(line.currentModel)} on the same terms.
            </span>
          </caption>
          <thead className="text-body">
            <tr className="border-b border-ink/10">
              <th scope="col" className="py-2 pr-4 font-medium">Model</th>
              <th scope="col" className="py-2 pr-4 font-medium">Quality tier for this task</th>
              <th scope="col" className="py-2 pr-4 font-medium">Cost / month</th>
              <th scope="col" className="py-2 font-medium">Trade-off</th>
            </tr>
          </thead>
          <tbody>
            {line.options.map((o) => (
              <tr key={o.model} className="border-b border-ink/5 last:border-0">
                <td className="py-2 pr-4 font-medium">{modelName(o.model)}</td>
                <td className="py-2 pr-4">{o.tier ? TIER_LABEL[o.tier] : 'Not rated for this task'}</td>
                <td className="py-2 pr-4 tabular-nums">{usd(o.monthlyCost)}</td>
                <td className="py-2">{o.tradeOff}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
