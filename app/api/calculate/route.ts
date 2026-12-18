import { calculateReport } from '../../../lib/engine';
import { saveReport } from '../../../lib/db';
import { WorkloadSchema } from '../../../lib/schema';

const MAX_BODY_BYTES = 50_000;

export async function POST(request: Request) {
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
    return Response.json({ id });
  } catch (err) {
    console.error('saveReport failed', err);
    return Response.json({ error: 'Could not save the report. Please try again.' }, { status: 500 });
  }
}
