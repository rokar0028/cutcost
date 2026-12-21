import { createHmac } from 'node:crypto';
import { sql } from './db';

export { LIMITS } from './schema';

/** UTC start of the current hour or day. */
export function windowStart(unit: 'hour' | 'day', now = new Date()): Date {
  const d = new Date(now);
  d.setUTCMinutes(0, 0, 0);
  if (unit === 'day') d.setUTCHours(0);
  return d;
}

/** Client IP as an HMAC, so counters never hold a raw (personal) IP. */
export function ipKey(request: Request): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || 'unknown';
  const secret = process.env.IP_HASH_SECRET;
  if (!secret) throw new Error('IP_HASH_SECRET is not set');
  return createHmac('sha256', secret).update(ip).digest('hex').slice(0, 16);
}

/** Counts this request first, then compares, so concurrent requests can't both slip under the limit. */
export async function hit(key: string, unit: 'hour' | 'day', limit: number): Promise<boolean> {
  const rows = await sql()`insert into rate_counters (key, window_start, count) values (${key}, ${windowStart(unit).toISOString()}, 1)
    on conflict (key, window_start) do update set count = rate_counters.count + 1 returning count`;
  return Number(rows[0].count) <= limit;
}

/** Gives one count back, for work that was counted but did not happen (e.g. an email that failed to send). */
export async function release(key: string, unit: 'hour' | 'day'): Promise<void> {
  await sql()`update rate_counters set count = greatest(count - 1, 0) where key = ${key} and window_start = ${windowStart(unit).toISOString()}`;
}

/** Drops counters older than two days; called once per LLM call, so no cron is needed. */
export async function pruneCounters(): Promise<void> {
  await sql()`delete from rate_counters where window_start < now() - interval '2 days'`;
}
