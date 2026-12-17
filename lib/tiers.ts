// Quality tier per task type. Source of truth: MODEL_TIERS.md section 1 (keep in sync).
import type { Quality, TaskType } from './engine-types';

const ASTRA = 'openai/gpt-6.3-astra', SOL = 'openai/gpt-6.2-sol', LUNA = 'openai/gpt-6-luna';
const OPUS = 'anthropic/claude-opus-5-5', SONNET = 'anthropic/claude-sonnet-5-5', HAIKU = 'anthropic/claude-haiku-5-5';
const CARBON = 'google/gemini-4-carbon', FLASH = 'google/gemini-3.8-flash', FLASH_LITE = 'google/gemini-2.5-flash-lite';
const LARGE = 'mistral/mistral-large-4-0', SMALL4 = 'mistral/mistral-small-4-0-26-03', MINISTRAL = 'mistral/ministral-3-3b-25-12';
const V4PRO = 'deepseek/deepseek-v4-pro', DS_FLASH = 'deepseek/deepseek-flash';
const OSS120 = 'groq/openai/gpt-oss-120b', OSS20 = 'groq/openai/gpt-oss-20b';

const FRONTIER = [ASTRA, OPUS, CARBON];
const MIDS_AND_FLAGSHIPS = [SOL, SONNET, FLASH, SMALL4, LARGE, V4PRO, OSS120];
const SMALLS = [LUNA, HAIKU, FLASH_LITE, MINISTRAL, DS_FLASH, OSS20];

function row(good: string[], cheapest: string[], excluded: string[] = []): Record<string, Quality | null> {
  const r: Record<string, Quality | null> = {};
  for (const k of FRONTIER) r[k] = 'frontier';
  for (const k of good) r[k] = 'good_enough';
  for (const k of cheapest) r[k] = 'cheapest';
  for (const k of excluded) r[k] = null;
  return r;
}

const CHAT_OR_CODE = row([SOL, SONNET, FLASH, LARGE, V4PRO, OSS120], [...SMALLS, SMALL4]);
const BROAD = row(MIDS_AND_FLAGSHIPS, SMALLS);

export const TIERS: Record<TaskType, Record<string, Quality | null>> = {
  chat: CHAT_OR_CODE,
  code: CHAT_OR_CODE,
  classification: row([...MIDS_AND_FLAGSHIPS, HAIKU, LUNA, FLASH_LITE], [MINISTRAL, DS_FLASH, OSS20]),
  summarisation: BROAD,
  rag: BROAD,
  agentic: row([SOL, SONNET, LARGE, V4PRO], [FLASH, SMALL4, OSS120], SMALLS),
};

export const RANK: Record<Quality, number> = { cheapest: 1, good_enough: 2, frontier: 3 };

/** Tier of a model for a task; null = not allowed for that task. */
export function tierOf(task: TaskType, model: string): Quality | null {
  return TIERS[task][model] ?? null;
}
