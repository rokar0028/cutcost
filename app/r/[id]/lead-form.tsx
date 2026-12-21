'use client';

import { useEffect, useRef, useState } from 'react';
import { ROLES, SPEND_BANDS } from '../../../lib/schema';

const CONTACT = 'kartik.agrawal.dev@gmail.com';

type Props = { reportId: string; kind: 'report' | 'price_alert'; label: string; offerCall?: boolean; dark?: boolean };

export default function LeadForm({ reportId, kind, label, offerCall, dark }: Props) {
  const [status, setStatus] = useState<'idle' | 'pending' | 'error' | 'done'>('idle');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [role, setRole] = useState('');
  const [spend, setSpend] = useState('');
  const doneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (status === 'done') doneRef.current?.focus(); // the form it replaces held the focus
  }, [status]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const value = (name: string) => String(f.get(name) ?? '').trim() || undefined;
    const amount = value('spendUsd');
    setStatus('pending');
    setMessage('');
    try {
      const res = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportId,
          kind,
          email: value('email'),
          company: value('company'),
          role: value('role'),
          roleOther: value('roleOther'),
          spendBand: spend === 'exact' ? undefined : value('spend'),
          spendUsd: amount === undefined ? undefined : Number(amount),
          wantsCall: f.get('wantsCall') === 'on',
          ownEmail: f.get('ownEmail') === 'on',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!data.ok) throw new Error(data.error ?? 'Something went wrong. Please try again.');
      setMessage(
        kind === 'price_alert' ? 'Saved. We’ve noted your request for price updates.'
          : data.emailed ? 'Sent. Check your inbox for the report link.'
          : 'Saved, but we couldn’t email you. Keep this link to your report:',
      );
      setLink(kind === 'report' ? data.url : '');
      setStatus('done');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setStatus('error');
    }
  }

  const muted = dark ? 'text-paper/80' : 'text-body';
  const field = `mt-1 w-full rounded-lg border px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-accent ${dark ? 'border-paper/40 bg-ink text-paper' : 'border-ink/40 bg-paper text-ink'}`;
  const caption = 'block text-sm font-medium';
  const optional = <span className={`font-normal ${muted}`}> (optional)</span>;

  if (status === 'done') {
    return (
      <div ref={doneRef} role="status" tabIndex={-1} className="mt-5 focus:outline-none">
        <p className="font-semibold">{message}</p>
        {link && <a href={link} className="mt-1 inline-block break-all underline">{link}</a>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
      <label className={`${caption} sm:col-span-2`}>
        Email
        <input name="email" type="email" required maxLength={254} autoComplete="email" className={field} />
      </label>
      {kind === 'report' && (
        <>
          <label className={`${caption} sm:col-span-2`}>
            Company{optional}
            <input name="company" maxLength={100} autoComplete="organization" className={field} />
          </label>
          <div className="flex flex-col gap-3">
            <label className={caption}>
              Role{optional}
              <select name="role" value={role} onChange={(e) => setRole(e.target.value)} className={field}>
                <option value="">Choose…</option>
                {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {role === 'other' && (
              <label className={caption}>
                Your role
                <input name="roleOther" maxLength={60} className={field} />
              </label>
            )}
          </div>
          <div className="flex flex-col gap-3">
            <label className={caption}>
              Monthly LLM spend{optional}
              <select name="spend" value={spend} onChange={(e) => setSpend(e.target.value)} className={field}>
                <option value="">Choose…</option>
                {Object.entries(SPEND_BANDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                <option value="exact">Enter exact amount</option>
              </select>
            </label>
            {spend === 'exact' && (
              <label className={caption}>
                Amount in US$ per month
                <input name="spendUsd" type="number" min={0} max={1e9} step={1} className={field} />
              </label>
            )}
          </div>
        </>
      )}
      {offerCall && (
        <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
          <input name="wantsCall" type="checkbox" className="size-5 accent-accent" />
          I&rsquo;d like a call with Meterline
        </label>
      )}
      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input name="ownEmail" type="checkbox" required className="mt-0.5 size-5 shrink-0 accent-accent" />
        This is my own email address.
      </label>
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={status === 'pending'}
          className={`rounded-full px-5 py-2.5 font-semibold disabled:opacity-60 ${dark ? 'bg-accent text-ink' : 'bg-ink text-paper'}`}
        >
          {status === 'pending' ? 'Saving…' : label}
        </button>
        <p role="status" className="mt-2 text-sm font-medium">{message}</p>
        <p className={`mt-1 text-xs ${muted}`}>
          {kind === 'report'
            ? 'We’ll try to email you this report link; if it can’t be sent, the link is shown here. Meterline may contact you about these savings.'
            : 'We save your email only for price updates.'}{' '}
          Kept for up to 12 months. To delete your details, write to{' '}
          <a href={`mailto:${CONTACT}`} className="underline">{CONTACT}</a>.
        </p>
      </div>
    </form>
  );
}
