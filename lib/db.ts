import { randomBytes } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import type { Report, WorkloadLine } from './engine-types';
import { MODELS } from './pricing';
import type { Lead } from './schema';

export type StoredReport = { input: WorkloadLine[]; result: Report; pricesCheckedAt: string };

export function sql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return neon(url);
}

export async function saveReport(input: WorkloadLine[], result: Report): Promise<string> {
  const id = randomBytes(9).toString('base64url');
  const checked = MODELS.map((m) => m.checkedAt).sort()[0];
  await sql()`insert into reports (id, input, result, prices_checked_at)
    values (${id}, ${JSON.stringify(input)}::jsonb, ${JSON.stringify(result)}::jsonb, ${checked})`;
  return id;
}

export async function getReport(id: string): Promise<StoredReport | null> {
  if (!/^[A-Za-z0-9_-]{12}$/.test(id)) return null;
  const rows = await sql()`select input, result, prices_checked_at::text as checked from reports where id = ${id}`;
  if (rows.length === 0) return null;
  const r = rows[0];
  return { input: r.input, result: r.result, pricesCheckedAt: r.checked };
}

/** Cheap existence check for proxy.ts, so a missing report can answer 404 before the page starts streaming. */
export async function reportExists(id: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{12}$/.test(id)) return false;
  return (await sql()`select 1 from reports where id = ${id}`).length > 0;
}

/** Leads hold personal data: write-only from the app, and no page reads them. */
export async function saveLead(l: Lead): Promise<string> {
  const id = randomBytes(9).toString('base64url');
  await sql()`insert into leads (id, report_id, kind, email, company, role, role_other, spend_band, spend_usd, wants_call)
    values (${id}, ${l.reportId}, ${l.kind}, ${l.email}, ${l.company || null}, ${l.role ?? null}, ${l.roleOther || null},
      ${l.spendBand ?? null}, ${l.spendUsd ?? null}, ${l.wantsCall})`;
  return id;
}

/** Deletes what the page promises to forget: leads after 12 months, and reports after 12 months unless a newer lead still points at one. */
export async function purgeExpired(): Promise<void> {
  await sql()`delete from leads where created_at < now() - interval '12 months'`;
  await sql()`delete from reports r where r.created_at < now() - interval '12 months'
    and not exists (select 1 from leads l where l.report_id = r.id)`;
}

export async function markEmailed(leadId: string): Promise<void> {
  await sql()`update leads set emailed = true where id = ${leadId}`;
}
