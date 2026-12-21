// Prices in USD per 1M tokens. Source of truth: PRICING_SOURCES.md (keep the two in sync).

export type Tier = 'flagship' | 'mid' | 'small';
/** Whether the batch discount also applies to cached input on that provider. */
export type Stacking = 'yes' | 'no' | 'unverified';

export type ModelPrice = {
  provider: string;
  id: string;
  name: string;
  tier: Tier;
  inputPerM: number;
  outputPerM: number;
  /** First write of a cached prefix. Equals inputPerM where no write fee is charged. */
  cacheWritePerM: number;
  /** null = no cache price published, so no caching lever. */
  cacheReadPerM: number | null;
  /** null = no batch API published, so no batch lever. */
  batchInputPerM: number | null;
  batchOutputPerM: number | null;
  batchCacheStack: Stacking;
  /** Shortest repeated prefix the provider will cache. */
  minCacheTokens: number;
  /** Largest input + output per request (OpenAI: its 922k max-input limit). */
  contextTokens: number;
  /** Above `over` input tokens, the whole request is billed at these multiples (cache prices follow input). */
  longPrompt?: { over: number; input: number; output: number };
  sourceUrl: string;
  checkedAt: string;
};

export const COMMITTED_DISCOUNT = 0.2; // Meterline flat 20% off list: assumption from the brief.

const CHECKED = '2026-12-17';
const OPENAI = 'https://developers.openai.com/api/docs/pricing';
const ANTHROPIC = 'https://platform.claude.com/docs/en/about-claude/pricing';
const GEMINI = 'https://aistudio.google.com/docs/pricing';
const MISTRAL = 'https://docs.mistral.ai/inference/pricing';
const DEEPSEEK = 'https://api-docs.deepseek.com/quick_start/pricing';
const GROQ = 'https://console.groq.com/docs/models';

export const MODELS: ModelPrice[] = [
  // OpenAI
  { provider: 'openai', id: 'gpt-6.3-astra', name: 'GPT-6.3 Astra', tier: 'flagship', inputPerM: 8, outputPerM: 40, cacheWritePerM: 10, cacheReadPerM: 0.4, batchInputPerM: 4, batchOutputPerM: 20, batchCacheStack: 'yes', minCacheTokens: 1024, contextTokens: 922_000, longPrompt: { over: 272_000, input: 2, output: 1.5 }, sourceUrl: OPENAI, checkedAt: CHECKED },
  { provider: 'openai', id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol', tier: 'mid', inputPerM: 2, outputPerM: 10, cacheWritePerM: 2.5, cacheReadPerM: 0.1, batchInputPerM: 1, batchOutputPerM: 5, batchCacheStack: 'yes', minCacheTokens: 1024, contextTokens: 922_000, longPrompt: { over: 272_000, input: 2, output: 1.5 }, sourceUrl: OPENAI, checkedAt: CHECKED },
  { provider: 'openai', id: 'gpt-6-luna', name: 'GPT-6 Luna', tier: 'small', inputPerM: 0.1, outputPerM: 0.5, cacheWritePerM: 0.125, cacheReadPerM: 0.01, batchInputPerM: 0.05, batchOutputPerM: 0.25, batchCacheStack: 'yes', minCacheTokens: 1024, contextTokens: 922_000, longPrompt: { over: 272_000, input: 2, output: 1.5 }, sourceUrl: OPENAI, checkedAt: CHECKED },

  // Anthropic
  { provider: 'anthropic', id: 'claude-opus-5-5', name: 'Claude Opus 5.5', tier: 'flagship', inputPerM: 4, outputPerM: 20, cacheWritePerM: 5, cacheReadPerM: 0.2, batchInputPerM: 2, batchOutputPerM: 10, batchCacheStack: 'yes', minCacheTokens: 512, contextTokens: 1_000_000, sourceUrl: ANTHROPIC, checkedAt: CHECKED },
  { provider: 'anthropic', id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', tier: 'mid', inputPerM: 2, outputPerM: 10, cacheWritePerM: 2.5, cacheReadPerM: 0.1, batchInputPerM: 1, batchOutputPerM: 5, batchCacheStack: 'yes', minCacheTokens: 512, contextTokens: 1_000_000, sourceUrl: ANTHROPIC, checkedAt: CHECKED },
  { provider: 'anthropic', id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', tier: 'small', inputPerM: 0.1, outputPerM: 0.5, cacheWritePerM: 0.125, cacheReadPerM: 0.01, batchInputPerM: 0.05, batchOutputPerM: 0.25, batchCacheStack: 'yes', minCacheTokens: 512, contextTokens: 1_000_000, longPrompt: { over: 100_000, input: 5, output: 5 }, sourceUrl: ANTHROPIC, checkedAt: CHECKED },

  // Google Gemini (implicit caching, no write fee)
  { provider: 'google', id: 'gemini-4-carbon', name: 'Gemini 4 Carbon', tier: 'flagship', inputPerM: 4, outputPerM: 20, cacheWritePerM: 4, cacheReadPerM: 0.2, batchInputPerM: 2, batchOutputPerM: 10, batchCacheStack: 'unverified', minCacheTokens: 4096, contextTokens: 1_048_576, sourceUrl: GEMINI, checkedAt: CHECKED },
  { provider: 'google', id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', tier: 'mid', inputPerM: 0.75, outputPerM: 3.75, cacheWritePerM: 0.75, cacheReadPerM: 0.075, batchInputPerM: 0.375, batchOutputPerM: 1.875, batchCacheStack: 'unverified', minCacheTokens: 4096, contextTokens: 1_048_576, sourceUrl: GEMINI, checkedAt: CHECKED },
  { provider: 'google', id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash-Lite', tier: 'small', inputPerM: 0.1, outputPerM: 0.4, cacheWritePerM: 0.1, cacheReadPerM: 0.01, batchInputPerM: 0.05, batchOutputPerM: 0.2, batchCacheStack: 'unverified', minCacheTokens: 4096, contextTokens: 1_048_576, sourceUrl: GEMINI, checkedAt: CHECKED },

  // Mistral (batch derived from the stated 50% discount)
  { provider: 'mistral', id: 'mistral-large-4-0', name: 'Mistral Large 4', tier: 'flagship', inputPerM: 0.7, outputPerM: 2.1, cacheWritePerM: 0.7, cacheReadPerM: 0.07, batchInputPerM: 0.35, batchOutputPerM: 1.05, batchCacheStack: 'unverified', minCacheTokens: 64, contextTokens: 1_000_000, sourceUrl: MISTRAL, checkedAt: CHECKED },
  { provider: 'mistral', id: 'mistral-small-4-0-26-03', name: 'Mistral Small 4', tier: 'mid', inputPerM: 0.15, outputPerM: 0.6, cacheWritePerM: 0.15, cacheReadPerM: null, batchInputPerM: 0.075, batchOutputPerM: 0.3, batchCacheStack: 'unverified', minCacheTokens: 64, contextTokens: 256_000, sourceUrl: MISTRAL, checkedAt: CHECKED },
  { provider: 'mistral', id: 'ministral-3-3b-25-12', name: 'Ministral 3 (3B)', tier: 'small', inputPerM: 0.1, outputPerM: 0.1, cacheWritePerM: 0.1, cacheReadPerM: null, batchInputPerM: 0.05, batchOutputPerM: 0.05, batchCacheStack: 'unverified', minCacheTokens: 64, contextTokens: 256_000, sourceUrl: MISTRAL, checkedAt: CHECKED },

  // DeepSeek (peak prices; only two current models, no batch API)
  { provider: 'deepseek', id: 'deepseek-v4-pro', name: 'DeepSeek V4 Pro', tier: 'flagship', inputPerM: 1.32, outputPerM: 3.96, cacheWritePerM: 1.32, cacheReadPerM: 0.044, batchInputPerM: null, batchOutputPerM: null, batchCacheStack: 'no', minCacheTokens: 0, contextTokens: 1_000_000, sourceUrl: DEEPSEEK, checkedAt: CHECKED },
  { provider: 'deepseek', id: 'deepseek-flash', name: 'DeepSeek Flash', tier: 'small', inputPerM: 0.3, outputPerM: 1.2, cacheWritePerM: 0.3, cacheReadPerM: 0.006, batchInputPerM: null, batchOutputPerM: null, batchCacheStack: 'no', minCacheTokens: 0, contextTokens: 1_000_000, sourceUrl: DEEPSEEK, checkedAt: CHECKED },

  // Groq, hosted open-weight (cache and batch derived from stated 50% discounts)
  { provider: 'groq', id: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B (Groq)', tier: 'flagship', inputPerM: 0.33, outputPerM: 0.71, cacheWritePerM: 0.33, cacheReadPerM: 0.165, batchInputPerM: 0.165, batchOutputPerM: 0.355, batchCacheStack: 'no', minCacheTokens: 1024, contextTokens: 131_072, sourceUrl: GROQ, checkedAt: CHECKED },
  { provider: 'groq', id: 'openai/gpt-oss-20b', name: 'GPT-OSS 20B (Groq)', tier: 'small', inputPerM: 0.17, outputPerM: 0.36, cacheWritePerM: 0.17, cacheReadPerM: 0.085, batchInputPerM: 0.085, batchOutputPerM: 0.18, batchCacheStack: 'no', minCacheTokens: 1024, contextTokens: 131_072, sourceUrl: GROQ, checkedAt: CHECKED },
];

export const PROVIDER_NAMES: Record<string, string> = {
  openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google', mistral: 'Mistral', deepseek: 'DeepSeek', groq: 'Groq',
};

/** Display name for a `provider/id` key; falls back to the key itself. */
export function modelName(key: string): string {
  return MODELS.find((m) => `${m.provider}/${m.id}` === key)?.name ?? key;
}
