// One input schema for the form, the calculate route and (Phase 5) the AI intake.
// Mirrors validate() in lib/engine.ts, which stays as the last guard.
import { z } from 'zod';
import { MODELS } from './pricing';

export const MAX_LINES = 20;
/** Abuse limits (PHASE5_PLAN.md Step 0). Here, not in lib/limits.ts, because the intake box needs maxInputChars in the browser. */
export const LIMITS = {
  maxInputChars: 2000,
  intakePerIpPerHour: 10,
  calculatePerIpPerHour: 50,
  llmCallsPerDay: 200,
  llmTimeoutMs: 10_000,
  leadPerIpPerHour: 5,
  emailsPerDay: 50,
} as const;
const MODEL_KEYS = MODELS.map((m) => `${m.provider}/${m.id}`) as [string, ...string[]];
const share = z.number('Enter a number').min(0, 'Must be 0–100%').max(1, 'Must be 0–100%');

export const LineSchema = z.object({
  id: z.string().min(1).max(40),
  model: z.enum(MODEL_KEYS, 'Pick a model from the list'),
  requestsPerMonth: z.number('Enter a number').min(0, 'Must be 0 or more').max(1e9, 'At most 1 billion'),
  inputTokens: z.number('Enter a number').min(0, 'Must be 0 or more').max(1e6, 'At most 1 million'),
  outputTokens: z.number('Enter a number').min(0, 'Must be 0 or more').max(1e6, 'At most 1 million'),
  taskType: z.enum(['chat', 'classification', 'summarisation', 'code', 'rag', 'agentic']),
  quality: z.enum(['frontier', 'good_enough', 'cheapest']),
  prefixShare: share,
  deferrableShare: share,
  routingShare: share.optional(),
});

export const WorkloadSchema = z.object({
  lines: z.array(LineSchema).min(1, 'Add at least one line').max(MAX_LINES, `At most ${MAX_LINES} lines`),
});

export const ROLES = { founder: 'Founder', engineer: 'Engineer', eng_lead: 'Engineering lead', other: 'Other' } as const;
export const SPEND_BANDS = {
  lt_1k: 'Under $1,000',
  '1k_10k': '$1,000–$10,000',
  '10k_50k': '$10,000–$50,000',
  gt_50k: 'Over $50,000',
  not_sure: 'Not sure',
} as const;
const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export function bandForSpend(usd: number): keyof typeof SPEND_BANDS {
  return usd < 1000 ? 'lt_1k' : usd < 10_000 ? '1k_10k' : usd <= 50_000 ? '10k_50k' : 'gt_50k';
}

/** Lead form input. An exact amount wins over a picked band; typed role text is kept only for "Other". */
export const LeadSchema = z
  .object({
    reportId: z.string().regex(/^[A-Za-z0-9_-]{12}$/),
    kind: z.enum(['report', 'price_alert']),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address')),
    company: z.string().trim().max(100).optional(),
    role: z.enum(keys(ROLES)).optional(),
    roleOther: z.string().trim().max(60).optional(),
    spendBand: z.enum(keys(SPEND_BANDS)).optional(),
    spendUsd: z.number().int('Enter a whole number').min(0).max(1e9, 'At most 1 billion').optional(),
    wantsCall: z.boolean().default(false),
    // Not verification (we can't send mail to strangers yet), but a recorded statement that the address is theirs.
    ownEmail: z.literal(true, 'Please confirm this is your own email address'),
  })
  .transform((l) => ({
    ...l,
    roleOther: l.role === 'other' ? l.roleOther : undefined,
    spendBand: l.spendUsd === undefined ? l.spendBand : bandForSpend(l.spendUsd),
  }));
export type Lead = z.infer<typeof LeadSchema>;
