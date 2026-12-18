// One input schema for the form, the calculate route and (Phase 5) the AI intake.
// Mirrors validate() in lib/engine.ts, which stays as the last guard.
import { z } from 'zod';
import { MODELS } from './pricing';

export const MAX_LINES = 20;
/** Abuse limits (PHASE5_PLAN.md Step 0). Here, not in lib/limits.ts, because the intake box needs maxInputChars in the browser. */
export const LIMITS = {
  maxInputChars: 2000,
  intakePerIpPerHour: 10,
  calculatePerIpPerHour: 30,
  llmCallsPerDay: 200,
  llmTimeoutMs: 10_000,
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
