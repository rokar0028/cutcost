'use client';

import { useState } from 'react';
import type { WorkloadLine } from '../lib/engine-types';
import { LIMITS } from '../lib/schema';

export type IntakeFill = { lines: WorkloadLine[]; labels: Record<string, string>; inferred: Record<string, string[]>; note?: string };

export default function IntakeBox({ onFilled }: { onFilled: (fill: IntakeFill) => void }) {
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'idle' | 'pending' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function fill() {
    if (!text.trim()) {
      setStatus('error');
      setMessage('Describe at least one workload first.');
      return;
    }
    setStatus('pending');
    setMessage('');
    try {
      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!data.ok) throw new Error(data.message ?? 'The AI helper isn’t responding right now. You can fill in the form below instead.');
      setStatus('idle');
      onFilled(data);
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Something went wrong. You can fill in the form below instead.');
      document.getElementById('l0-model')?.focus(); // fallback: straight to the manual form
    }
  }

  return (
    <div className="rounded-2xl border border-ink/10 bg-white p-5 sm:p-6">
      <label htmlFor="intake-text" className="block font-display text-lg font-semibold">
        Describe your workload in plain English
      </label>
      <p id="intake-hint" className="mt-1 text-sm text-body">
        For example: &ldquo;Support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly
        job that tags 200k tickets.&rdquo; AI fills the form below; you check it before anything is calculated.
      </p>
      <textarea
        id="intake-text"
        rows={4}
        maxLength={LIMITS.maxInputChars}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-describedby="intake-hint intake-privacy intake-count"
        className="mt-3 w-full rounded-lg border border-ink/20 bg-paper px-3 py-2.5 text-ink focus:border-ink focus:outline-none focus:ring-2 focus:ring-accent"
      />
      <div className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-body">
        <p id="intake-privacy">
          Sent to Google&rsquo;s Gemini free tier: Google may use it to improve its products and people may read it.
          Don&rsquo;t include names, emails or secrets.
        </p>
        <p id="intake-count">{text.length.toLocaleString('en-US')} / {LIMITS.maxInputChars.toLocaleString('en-US')} characters</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={fill}
          disabled={status === 'pending'}
          className="rounded-full border border-ink px-5 py-3 font-medium hover:bg-ink hover:text-paper disabled:opacity-60"
        >
          {status === 'pending' ? 'Reading your description…' : 'Fill the form for me'}
        </button>
        <p role="status" aria-live="polite" className={status === 'error' ? 'text-today' : 'text-body'}>
          {message}
        </p>
      </div>
    </div>
  );
}
