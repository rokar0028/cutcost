'use client';

import { use, useLayoutEffect, useRef, useState } from 'react';
import { browser } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ROUTING_DEFAULTS } from '../lib/engine';
import type { Quality, TaskType, WorkloadLine } from '../lib/engine-types';
import { MODELS, PROVIDER_NAMES } from '../lib/pricing';
import { MAX_LINES, WorkloadSchema } from '../lib/schema';
import IntakeBox, { type IntakeFill } from './intake-box';

const STORAGE_KEY = 'cutcost.workload.v1';
const GUESS_KEY = 'cutcost.inferred.v1'; // separate key, so restore() of saved lines is unchanged

const TASKS: [TaskType, string][] = [
  ['chat', 'Chat'], ['classification', 'Classification / extraction'], ['summarisation', 'Summarisation'],
  ['code', 'Code generation'], ['rag', 'RAG / Q&A'], ['agentic', 'Agentic / multi-step'],
];
const QUALITIES: [Quality, string][] = [
  ['frontier', 'Must stay frontier'], ['good_enough', 'Good enough is fine'], ['cheapest', 'Cheapest that works'],
];
const PROVIDERS = [...new Set(MODELS.map((m) => m.provider))];
const KEYS = new Set(MODELS.map((m) => `${m.provider}/${m.id}`));

const EXAMPLE: WorkloadLine = {
  id: 'line-1', model: 'anthropic/claude-opus-5-5', requestsPerMonth: 100_000, inputTokens: 1000, outputTokens: 500,
  taskType: 'chat', quality: 'good_enough', prefixShare: 0.8, deferrableShare: 0.5,
};
const BLANK: Omit<WorkloadLine, 'id'> = {
  model: 'openai/gpt-6.2-sol', requestsPerMonth: NaN, inputTokens: NaN, outputTokens: NaN,
  taskType: 'chat', quality: 'good_enough', prefixShare: 0, deferrableShare: 0,
};

type Errors = Record<string, string>;
const num = (v: unknown) => (typeof v === 'number' ? v : NaN); // JSON turns an empty field (NaN) into null

/** Restore saved lines, keeping what is usable; bad or missing values come back empty so the visitor sees them. */
export function restore(): WorkloadLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_LINES) return [EXAMPLE];
    return raw.map((l, i): WorkloadLine => ({
      id: typeof l?.id === 'string' ? l.id : `line-${i + 1}`,
      model: KEYS.has(l?.model) ? l.model : BLANK.model,
      requestsPerMonth: num(l?.requestsPerMonth),
      inputTokens: num(l?.inputTokens),
      outputTokens: num(l?.outputTokens),
      taskType: TASKS.some(([t]) => t === l?.taskType) ? l.taskType : 'chat',
      quality: QUALITIES.some(([q]) => q === l?.quality) ? l.quality : 'good_enough',
      prefixShare: num(l?.prefixShare),
      deferrableShare: num(l?.deferrableShare),
      routingShare: typeof l?.routingShare === 'number' ? l.routingShare : undefined,
    }));
  } catch {
    return [EXAMPLE];
  }
}

/** AI guesses per line id: the card label and the fields still to check. Kept across reloads like the lines. */
type Guesses = Record<string, { label: string; fields: string[] }>;
/** Keeps only well-formed entries, so edited or stale storage can't crash a card. */
export function restoreGuesses(): Guesses {
  try {
    const raw = JSON.parse(localStorage.getItem(GUESS_KEY) ?? '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const ok: Guesses = {};
    for (const [id, g] of Object.entries(raw as Record<string, { label?: unknown; fields?: unknown }>)) {
      if (Array.isArray(g?.fields)) {
        ok[id] = { label: typeof g.label === 'string' ? g.label : '', fields: g.fields.filter((f) => typeof f === 'string') };
      }
    }
    return ok;
  } catch {
    return {};
  }
}

const pct = (share: number) => (Number.isNaN(share) ? '' : +(share * 100).toFixed(2));

export default function WorkloadForm() {
  use(browser('The workload is restored from localStorage.'));
  const router = useRouter();
  const [lines, setLines] = useState<WorkloadLine[]>(restore);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'pending' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [guesses, setGuesses] = useState<Guesses>(restoreGuesses);
  const [notice, setNotice] = useState('');
  const [previous, setPrevious] = useState<{ lines: WorkloadLine[]; guesses: Guesses } | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  // Next hides this page instead of unmounting it, so without this the button is still "Calculating…" on return.
  useLayoutEffect(() => () => setStatus((s) => (s === 'pending' ? 'idle' : s)), []);

  function store(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // storage blocked or full: the form still works, it just won't survive a reload
    }
  }
  function save(next: WorkloadLine[]) {
    setLines(next);
    store(STORAGE_KEY, next);
  }
  function saveGuesses(next: Guesses) {
    setGuesses(next);
    store(GUESS_KEY, next);
  }
  function filled(fill: IntakeFill) {
    setPrevious({ lines, guesses });
    save(fill.lines);
    saveGuesses(Object.fromEntries(fill.lines.map((l) => [l.id, { label: fill.labels[l.id] ?? '', fields: fill.inferred[l.id] ?? [] }])));
    setErrors({});
    const n = fill.lines.length;
    setNotice(`AI filled ${n} workload${n === 1 ? '' : 's'}. Check the values marked “AI guess”, then press Check my savings.${fill.note ? ` ${fill.note}` : ''}`);
    requestAnimationFrame(() => noticeRef.current?.focus());
  }
  function undoFill() {
    if (!previous) return;
    save(previous.lines);
    saveGuesses(previous.guesses);
    setPrevious(null);
    setNotice('');
    setErrors({});
    requestAnimationFrame(() => document.getElementById('l0-model')?.focus()); // the banner and its button are gone
  }
  function update(i: number, patch: Partial<WorkloadLine>) {
    setPrevious(null); // the restore link only lasts until the next edit
    const lineId = lines[i].id;
    if (guesses[lineId]) {
      const keys = Object.keys(patch);
      saveGuesses({ ...guesses, [lineId]: { ...guesses[lineId], fields: guesses[lineId].fields.filter((f) => !keys.includes(f)) } });
    }
    save(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
    setErrors((errs) => {
      const next = { ...errs };
      for (const k of Object.keys(patch)) delete next[`lines.${i}.${k}`];
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = WorkloadSchema.safeParse({ lines });
    if (!parsed.success) {
      const errs: Errors = {};
      for (const issue of parsed.error.issues) errs[issue.path.join('.')] ??= issue.message;
      setErrors(errs);
      setStatus('error');
      setMessage('Please fix the highlighted fields.');
      const [, i, field] = parsed.error.issues[0].path;
      document.getElementById(`l${String(i)}-${field === 'routingShare' ? 'routing' : String(field)}`)?.focus();
      return;
    }
    setErrors({});
    setStatus('pending');
    setMessage('');
    try {
      const res = await fetch('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const data = await res.json().catch(() => ({})); // a platform error page is not JSON
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong.');
      router.push(`/r/${data.id}`);
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Something went wrong.');
    }
  }

  return (
    <div className="flex flex-col gap-6">
    <IntakeBox onFilled={filled} />
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      {notice && (
        <div ref={noticeRef} tabIndex={-1} role="status" className="rounded-2xl border border-saved/40 bg-saved/10 p-4 text-ink focus:outline-none">
          <p>{notice}</p>
          {previous && (
            <button type="button" onClick={undoFill} className="mt-2 text-sm underline">
              Restore my previous lines
            </button>
          )}
        </div>
      )}
      {lines.map((line, i) => (
        <LineCard
          key={line.id}
          line={line}
          index={i}
          guess={guesses[line.id]}
          errors={errors}
          canRemove={lines.length > 1}
          onChange={(patch) => update(i, patch)}
          onRemove={() => {
            setPrevious(null);
            save(lines.filter((_, j) => j !== i));
            setErrors({}); // indices shift, so old errors would point at the wrong line
          }}
        />
      ))}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={lines.length >= MAX_LINES}
          onClick={() => {
            setPrevious(null); // restoring now would delete the line being added
            save([...lines, { ...BLANK, id: crypto.randomUUID() }]);
          }}
          className="rounded-full border border-ink/20 px-5 py-3 font-medium hover:border-ink/50 disabled:opacity-40"
        >
          + Add another workload
        </button>
        <button
          type="submit"
          disabled={status === 'pending'}
          className="rounded-full bg-ink px-7 py-3 font-display text-lg font-semibold text-paper hover:bg-ink/85 disabled:opacity-60"
        >
          {status === 'pending' ? 'Calculating…' : 'Check my savings'}
        </button>
        <p role="status" aria-live="polite" className={status === 'error' ? 'text-today' : 'text-body'}>
          {status === 'pending' ? 'Calculating, the first run can take a few seconds.' : message}
        </p>
      </div>
    </form>
    </div>
  );
}

type CardProps = {
  line: WorkloadLine;
  index: number;
  guess?: { label: string; fields: string[] };
  errors: Errors;
  canRemove: boolean;
  onChange: (patch: Partial<WorkloadLine>) => void;
  onRemove: () => void;
};

export function LineCard({ line, index, guess, errors, canRemove, onChange, onRemove }: CardProps) {
  const id = (f: string) => `l${index}-${f}`;
  const g = (f: string) => guess?.fields.includes(f) ?? false;
  const err = (f: string) => errors[`lines.${index}.${f}`];
  const routing = line.routingShare ?? ROUTING_DEFAULTS[line.taskType];

  return (
    <fieldset className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
      {/* float keeps the legend inside the card instead of on the border */}
      <legend className="float-left mb-4 font-display text-lg font-semibold">Workload {index + 1}{guess?.label ? `: ${guess.label}` : ''}</legend>
      {canRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove workload ${index + 1}`}
          className="float-right text-sm text-body underline hover:text-ink"
        >
          Remove
        </button>
      )}

      <div className="clear-both grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field id={id('model')} label="Current model" guess={g('model')} error={err('model')}>
          <select
            id={id('model')}
            value={line.model}
            onChange={(e) => onChange({ model: e.target.value })}
            className={inputCls}
          >
            {PROVIDERS.map((p) => (
              <optgroup key={p} label={PROVIDER_NAMES[p] ?? p}>
                {MODELS.filter((m) => m.provider === p).map((m) => (
                  <option key={m.id} value={`${m.provider}/${m.id}`}>{m.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>

        <Field id={id('taskType')} label="Task type" guess={g('taskType')} error={err('taskType')}>
          <select
            id={id('taskType')}
            value={line.taskType}
            onChange={(e) => onChange({ taskType: e.target.value as TaskType, routingShare: undefined })}
            className={inputCls}
          >
            {TASKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>

        <Field id={id('quality')} label="Quality requirement" guess={g('quality')} error={err('quality')}>
          <select
            id={id('quality')}
            value={line.quality}
            onChange={(e) => onChange({ quality: e.target.value as Quality })}
            className={inputCls}
          >
            {QUALITIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>

        <NumberField id={id('requestsPerMonth')} label="Requests per month" guess={g('requestsPerMonth')} value={line.requestsPerMonth}
          error={err('requestsPerMonth')} onChange={(v) => onChange({ requestsPerMonth: v })} />
        <NumberField id={id('inputTokens')} label="Avg input tokens per request" guess={g('inputTokens')} value={line.inputTokens}
          error={err('inputTokens')} onChange={(v) => onChange({ inputTokens: v })} />
        <NumberField id={id('outputTokens')} label="Avg output tokens per request" guess={g('outputTokens')} value={line.outputTokens}
          error={err('outputTokens')} onChange={(v) => onChange({ outputTokens: v })} />

        <NumberField id={id('prefixShare')} label="Repeated prefix (% of input)" guess={g('prefixShare')} hint="System prompt or shared context sent every time"
          value={pct(line.prefixShare)} suffix="%" error={err('prefixShare')}
          onChange={(v) => onChange({ prefixShare: v / 100 })} />
        <NumberField id={id('deferrableShare')} label="Can wait up to 24 h (% of requests)" guess={g('deferrableShare')} hint="Used for batch pricing"
          value={pct(line.deferrableShare)} suffix="%" error={err('deferrableShare')}
          onChange={(v) => onChange({ deferrableShare: v / 100 })} />

        {line.quality !== 'frontier' && (
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor={id('routing')} className="block text-sm font-medium">
              Easy requests a small model could take: <span className="font-semibold">{Math.round(routing * 100)}%</span>
            </label>
            <input
              id={id('routing')}
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(routing * 100)}
              onChange={(e) => onChange({ routingShare: e.target.valueAsNumber / 100 })}
              aria-describedby={id('routing-hint')}
              className="mt-3 w-full accent-saved"
            />
            <p id={id('routing-hint')} className="mt-1 text-xs text-body">
              Assumption, default {Math.round(ROUTING_DEFAULTS[line.taskType] * 100)}% for this task.{' '}
              <a className="underline" href="https://github.com/rokar0028/cutcost/blob/main/MODEL_TIERS.md">Why</a>
            </p>
          </div>
        )}
      </div>
    </fieldset>
  );
}

const inputCls =
  'mt-1 w-full rounded-lg border border-ink/20 bg-paper px-3 py-2.5 text-ink focus:border-ink focus:outline-none focus:ring-2 focus:ring-accent aria-[invalid=true]:border-today';

type FieldProps = { id: string; label: string; error?: string; hint?: string; guess?: boolean; children: React.ReactNode };

function Field({ id, label, error, hint, guess, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {/* in the label text, so screen readers announce it with the field */}
        {guess && <span className="ml-2 inline-block whitespace-nowrap rounded bg-today/10 px-1.5 text-xs font-semibold text-today">AI guess</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-xs text-body">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-xs font-medium text-today">{error}</p>}
    </div>
  );
}

type NumberProps = {
  id: string;
  label: string;
  value: number | '';
  error?: string;
  hint?: string;
  guess?: boolean;
  suffix?: string;
  onChange: (v: number) => void;
};

function NumberField({ id, label, value, error, hint, guess, suffix, onChange }: NumberProps) {
  const described = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <Field id={id} label={label} error={error} hint={hint} guess={guess}>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          max={suffix ? 100 : undefined}
          value={Number.isNaN(value) ? '' : value}
          onChange={(e) => onChange(e.target.valueAsNumber)}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
          className={`${inputCls} ${suffix ? 'pr-8' : ''}`}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 mt-0.5 -translate-y-1/2 text-body">{suffix}</span>}
      </div>
    </Field>
  );
}
