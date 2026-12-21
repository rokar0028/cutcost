import { callGemini, GeminiHttpError, parseIntake } from '../../../lib/intake';
import { hit, ipKey, LIMITS, pruneCounters } from '../../../lib/limits';

export const maxDuration = 15;

// Gemini's free-tier terms allow only paid services for users in the EEA, Switzerland and the UK.
const PAID_ONLY = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL',
  'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'CH', 'GB',
]);
const FORM = ' You can fill in the form below instead.';

type Reason =
  | 'disabled' | 'bad_request' | 'too_long' | 'empty' | 'region' | 'rate_limited' | 'cap' | 'busy' | 'timeout' | 'error' | 'invalid';
const MESSAGES: Record<Reason, string> = {
  disabled: 'The AI helper is switched off right now.',
  bad_request: 'Send the description as text.',
  too_long: `Please keep the description under ${LIMITS.maxInputChars.toLocaleString('en-US')} characters.`,
  empty: 'We couldn’t find an LLM workload in that description.',
  region: 'The AI helper isn’t available in your region.',
  rate_limited: 'You’ve used the AI helper a lot this hour.',
  cap: 'The AI helper has hit today’s limit.',
  busy: 'The AI helper is busy right now. Try again in a minute.',
  timeout: 'The AI helper took too long to answer.',
  error: 'The AI helper isn’t responding right now.',
  invalid: 'The AI helper returned something we couldn’t use.',
};
const fail = (reason: Reason, status: number) => Response.json({ ok: false, reason, message: MESSAGES[reason] + FORM }, { status });

const isBusy = (err: GeminiHttpError) => err.status === 503 || err.status === 429;

/** Gemini's free tier fails about one call in six with 503/429 that clears in seconds, so one quick retry. Same 10 s budget for both tries. */
async function callWithRetry(text: string): Promise<string> {
  const signal = AbortSignal.timeout(LIMITS.llmTimeoutMs);
  try {
    return await callGemini(text, signal);
  } catch (err) {
    if (!(err instanceof GeminiHttpError)) throw err;
    console.warn('intake: Gemini answered', err.status); // the only record of why a visitor saw "busy"
    if (!isBusy(err)) throw err;
    await new Promise((r) => setTimeout(r, 1000));
    return callGemini(text, signal);
  }
}

export async function POST(request: Request) {
  // IP_HASH_SECRET too: without it the limiter can't run, and the intake must not call the LLM unlimited.
  if (!process.env.GEMINI_API_KEY || !process.env.IP_HASH_SECRET || process.env.INTAKE_DISABLED === '1') {
    console.error('intake disabled: GEMINI_API_KEY or IP_HASH_SECRET missing, or INTAKE_DISABLED=1');
    return fail('disabled', 503);
  }

  const body = await request.text();
  if (body.length > LIMITS.maxInputChars * 4) return fail('too_long', 413);
  let text: unknown;
  try {
    text = JSON.parse(body)?.text;
  } catch {
    return fail('bad_request', 400);
  }
  if (typeof text !== 'string') return fail('bad_request', 400);
  if (!text.trim()) return fail('empty', 400);
  if (text.length > LIMITS.maxInputChars) return fail('too_long', 413);

  if (PAID_ONLY.has(request.headers.get('x-vercel-ip-country') ?? '')) return fail('region', 403);

  try {
    // Per-IP first, so one visitor can't use up the whole day's cap.
    if (!(await hit(`intake:${ipKey(request)}`, 'hour', LIMITS.intakePerIpPerHour))) return fail('rate_limited', 429);
    if (!(await hit('llm:day', 'day', LIMITS.llmCallsPerDay))) return fail('cap', 503);
    await pruneCounters();
  } catch (err) {
    console.error('intake limits unavailable', err); // fail closed: no LLM call without a working cap
    return fail('error', 503);
  }

  let raw: string;
  try {
    raw = await callWithRetry(text.trim());
  } catch (err) {
    if (err instanceof Error && err.name === 'TimeoutError') return fail('timeout', 504);
    // Gemini's free tier answers 503 "high demand" or 429 when its own limits are hit.
    if (err instanceof GeminiHttpError && isBusy(err)) return fail('busy', 503);
    console.error('intake LLM call failed', err instanceof Error ? err.message : 'unknown');
    return fail('error', 502);
  }

  const result = parseIntake(raw, undefined, text);
  if (!result.ok) return result.reason === 'empty' ? fail('empty', 200) : fail('invalid', 502);
  return Response.json(result);
}
