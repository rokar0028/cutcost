import { getReport, markEmailed, purgeExpired, saveLead } from '../../../lib/db';
import { sendReportEmail } from '../../../lib/email';
import { hit, ipKey, LIMITS, release } from '../../../lib/limits';
import { LeadSchema, type Lead } from '../../../lib/schema';
import { SITE_URL } from '../../../lib/site';

export const maxDuration = 15; // Resend gets 10 s

const MAX_BODY_CHARS = 2000;
const fail = (status: number, error: string) => Response.json({ error }, { status });
// Name only: database errors can carry the row, which holds an email address.
const log = (what: string, err: unknown) => console.error(what, err instanceof Error ? err.name : 'unknown error');

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) return fail(413, 'Request too large.');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return fail(400, 'Body must be JSON.');
  }
  const parsed = LeadSchema.safeParse(body);
  if (!parsed.success) return fail(400, parsed.error.issues[0].message);
  const lead = parsed.data;

  try {
    if (!(await hit(`lead:${ipKey(request)}`, 'hour', LIMITS.leadPerIpPerHour))) {
      return fail(429, 'Too many requests from your network this hour. Please try again later.');
    }
  } catch (err) {
    log('lead rate limit unavailable', err); // fail closed: this route stores personal data and sends mail
    return fail(503, 'Something went wrong. Please try again in a minute.');
  }

  let id: string;
  try {
    if (!(await getReport(lead.reportId))) return fail(404, 'We can’t find that report.');
    id = await saveLead(lead);
    await purgeExpired().catch((err) => log('purge failed', err)); // enforces the 12-month promise; leads are rare, so one query is cheap
  } catch (err) {
    log('saveLead failed', err);
    return fail(500, 'We couldn’t save that. Please try again.');
  }

  const url = `${SITE_URL}/r/${lead.reportId}`;
  return Response.json({ ok: true, emailed: await email(lead, url, id), url });
}

/** The lead is already saved, so any failure here only means "no email"; the page shows the link instead. */
async function email(lead: Lead, url: string, id: string): Promise<boolean> {
  if (lead.kind !== 'report' || !process.env.RESEND_API_KEY) return false;
  try {
    if (!(await hit('email:day', 'day', LIMITS.emailsPerDay))) return false;
    await sendReportEmail(lead.email, url, lead.wantsCall, id);
  } catch (err) {
    await release('email:day', 'day').catch(() => {}); // a failed send must not use up a visitor's slot
    console.error('report email not sent', err instanceof Error ? err.message : 'unknown error');
    return false;
  }
  await markEmailed(id).catch((err) => log('markEmailed failed', err));
  return true;
}
