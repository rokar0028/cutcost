import { calculateReport } from '../../../lib/engine';
import { purgeExpired, saveReport } from '../../../lib/db';
import { WorkloadSchema } from '../../../lib/schema';
import { hit, ipKey, LIMITS } from '../../../lib/limits';

const MAX_BODY_BYTES = 50_000;

export async function POST(request: Request) {
  try {
    if (!(await hit(`calc:${ipKey(request)}`, 'hour', LIMITS.calculatePerIpPerHour))) {
      return Response.json({ error: 'Too many reports from your network this hour. Please try again later.' }, { status: 429 });
    }
  } catch (err) {
    console.error('calculate rate limit unavailable', err); // fail open: the brief requires limits on the lead and LLM routes only
  }

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return Response.json({ error: 'Request too large.' }, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: 'Body must be JSON.' }, { status: 400 });
  }
  const parsed = WorkloadSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: 'Some fields are invalid.', issues: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
      { status: 400 },
    );
  }

  const lines = parsed.data.lines;
  const report = calculateReport(lines);
  try {
    const id = await saveReport(lines, report);
    // shortcut: purge runs on ~2% of reports instead of a cron job; upgrade to a scheduled job if traffic grows.
    if (Math.random() < 0.02) await purgeExpired().catch((err) => console.error('purge failed', err instanceof Error ? err.name : 'unknown'));
    return Response.json({ id });
  } catch (err) {
    console.error('saveReport failed', err);
    return Response.json({ error: 'Could not save the report. Please try again.' }, { status: 500 });
  }
}
