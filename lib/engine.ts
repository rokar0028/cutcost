// Deterministic cost engine. Lever order per line (see ARCHITECTURE.md section 2):
// 1) routing OR downgrade, 2) batch, 3) caching, 4) committed discount.
// Each lever's saving is the drop from the previous step, so savings never double-count.
import type { LeverSavings, LineResult, ModelChange, ModelOption, Quality, Report, TaskType, WorkloadLine } from './engine-types';
import { COMMITTED_DISCOUNT, MODELS, type ModelPrice } from './pricing';
import { RANK, tierOf } from './tiers';

export const ROUTING_DEFAULTS: Record<TaskType, number> = {
  classification: 0.7,
  summarisation: 0.5,
  chat: 0.6,
  rag: 0.3,
  code: 0.2,
  agentic: 0.1,
};

/** One cache write every 5 minutes all month (Anthropic's default cache life, the shortest of our providers). */
export const CACHE_WRITES_PER_MONTH = 8760;

const keyOf = (m: ModelPrice) => `${m.provider}/${m.id}`;
const BY_KEY = new Map(MODELS.map((m) => [keyOf(m), m]));
const QUALITY_LABEL: Record<Quality, string> = { frontier: 'frontier', good_enough: 'good-enough', cheapest: 'cheapest-that-works' };
const TASK_LABEL: Record<TaskType, string> = {
  chat: 'chat', classification: 'classification', summarisation: 'summarisation', code: 'code', rag: 'RAG', agentic: 'agentic',
};

type Portion = { model: ModelPrice; n: number };
type Steps = { afterModel: number; afterBatch: number; afterCaching: number };
type CachePrices = { write: number; read: number } | null;

function validate(line: WorkloadLine): ModelPrice {
  const model = BY_KEY.get(line.model);
  if (!model) throw new Error(`Unknown model: ${line.model}`);
  for (const [name, v] of Object.entries({ requestsPerMonth: line.requestsPerMonth, inputTokens: line.inputTokens, outputTokens: line.outputTokens })) {
    if (!Number.isFinite(v) || v < 0) throw new Error(`${name} must be a number >= 0`);
  }
  const shares = { prefixShare: line.prefixShare, deferrableShare: line.deferrableShare, routingShare: line.routingShare ?? 0 };
  for (const [name, v] of Object.entries(shares)) {
    if (!Number.isFinite(v) || v < 0 || v > 1) throw new Error(`${name} must be between 0 and 1`);
  }
  if (!(line.taskType in ROUTING_DEFAULTS)) throw new Error(`Unknown task type: ${line.taskType}`);
  if (!(line.quality in RANK)) throw new Error(`Unknown quality: ${line.quality}`);
  return model;
}

/** The model's prices at this line's prompt length; some providers charge more for long prompts. */
function pricesAt(m: ModelPrice, line: WorkloadLine): ModelPrice {
  const long = m.longPrompt;
  if (!long || line.inputTokens <= long.over) return m;
  return {
    ...m,
    inputPerM: m.inputPerM * long.input,
    outputPerM: m.outputPerM * long.output,
    cacheWritePerM: m.cacheWritePerM * long.input,
    cacheReadPerM: m.cacheReadPerM === null ? null : m.cacheReadPerM * long.input,
    batchInputPerM: m.batchInputPerM === null ? null : m.batchInputPerM * long.input,
    batchOutputPerM: m.batchOutputPerM === null ? null : m.batchOutputPerM * long.output,
  };
}

const fits = (m: ModelPrice, line: WorkloadLine) => line.inputTokens + line.outputTokens <= m.contextTokens;

/** Lines whose current model can't hold one request. The maths still prices them, so the report must say so. */
export function contextOverflows(lines: WorkloadLine[]): { lineId: string; model: string; tokens: number; limit: number }[] {
  return lines.flatMap((l) => {
    const m = MODELS.find((x) => `${x.provider}/${x.id}` === l.model);
    return m && !fits(m, l) ? [{ lineId: l.id, model: l.model, tokens: l.inputTokens + l.outputTokens, limit: m.contextTokens }] : [];
  });
}

function listCost(model: ModelPrice, n: number, line: WorkloadLine): number {
  const m = pricesAt(model, line);
  return (n * (line.inputTokens * m.inputPerM + line.outputTokens * m.outputPerM)) / 1e6;
}

/** Cost of n requests at the given per-1M prices; with cache prices, the cheaper of cached and uncached. */
function streamCost(n: number, line: WorkloadLine, input: number, output: number, cache: CachePrices): number {
  const prefix = line.prefixShare * line.inputTokens;
  const rest = line.inputTokens - prefix;
  const plain = n * (line.inputTokens * input + line.outputTokens * output);
  if (!cache || n === 0) return plain / 1e6;
  const writes = Math.min(n, CACHE_WRITES_PER_MONTH);
  const cached =
    writes * (prefix * cache.write + rest * input) +
    (n - writes) * (prefix * cache.read + rest * input) +
    n * line.outputTokens * output;
  return Math.min(plain, cached) / 1e6;
}

function portionCosts(p: Portion, line: WorkloadLine): { batch: number; caching: number } {
  const m = pricesAt(p.model, line);
  const standardOnly = streamCosts(m, p.n, 0, line);
  if (m.batchInputPerM === null || m.batchOutputPerM === null) return standardOnly;
  // Where batch and caching don't stack, caching alone can beat batch, so batch is used only when it wins.
  const withBatch = streamCosts(m, p.n, line.deferrableShare * p.n, line);
  return withBatch.caching <= standardOnly.caching ? withBatch : standardOnly;
}

function streamCosts(m: ModelPrice, n: number, batched: number, line: WorkloadLine): { batch: number; caching: number } {
  const standard = n - batched;
  const cacheable = m.cacheReadPerM !== null && line.prefixShare * line.inputTokens >= m.minCacheTokens;
  const cache: CachePrices = cacheable ? { write: m.cacheWritePerM, read: m.cacheReadPerM as number } : null;

  let batchNoCache = 0;
  let batchCache = 0;
  if (batched > 0) {
    const bIn = m.batchInputPerM as number;
    const bOut = m.batchOutputPerM as number;
    const k = bIn / m.inputPerM;
    const batchCachePrices = cache && m.batchCacheStack === 'yes' ? { write: cache.write * k, read: cache.read * k } : null;
    batchNoCache = streamCost(batched, line, bIn, bOut, null);
    batchCache = streamCost(batched, line, bIn, bOut, batchCachePrices);
  }
  return {
    batch: streamCost(standard, line, m.inputPerM, m.outputPerM, null) + batchNoCache,
    caching: streamCost(standard, line, m.inputPerM, m.outputPerM, cache) + batchCache,
  };
}

function pipeline(portions: Portion[], line: WorkloadLine): Steps {
  let afterModel = 0, afterBatch = 0, afterCaching = 0;
  for (const p of portions) {
    afterModel += listCost(p.model, p.n, line);
    const c = portionCosts(p, line);
    afterBatch += c.batch;
    afterCaching += c.caching;
  }
  return { afterModel, afterBatch, afterCaching };
}

const money = (x: number) => Math.abs(x).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: Math.abs(x) >= 100 ? 0 : 2 });

function reasonFor(line: WorkloadLine, current: ModelPrice, change: ModelChange): string {
  const task = TASK_LABEL[line.taskType];
  const need = QUALITY_LABEL[line.quality];
  if (change.kind === 'downgrade') {
    const to = BY_KEY.get(change.to)!;
    // Compare what you'd pay after batch and caching, the same figure the options table ranks by.
    const now = pipeline([{ model: current, n: line.requestsPerMonth }], line).afterCaching;
    const then = pipeline([{ model: to, n: line.requestsPerMonth }], line).afterCaching;
    const pct = now > 0 ? Math.round((1 - then / now) * 100) : 0;
    return `${to.name} meets your ${need} need for ${task} at ${pct}% lower cost after batch and caching.`;
  }
  if (change.kind === 'routing') {
    const small = BY_KEY.get(change.small)!;
    return `Sending the easy ${Math.round(change.share * 100)}% of ${task} requests to ${small.name} keeps the hard ones on ${current.name}.`;
  }
  const tier = tierOf(line.taskType, keyOf(current));
  if (tier === null || RANK[tier] < RANK[line.quality]) {
    // Never claim the current model meets a need its tier says it doesn't.
    return `${current.name} is rated below your ${need} need for ${task}, so only pricing levers apply; the options below show models that meet it.`;
  }
  if (line.quality === 'frontier') return `You asked to stay on a frontier model, so ${current.name} stays.`;
  return `${current.name} is already the cheapest model that meets your ${need} need for ${task}.`;
}

/** Keep the current model for the hard requests and send the easy share to its provider's small model. */
function routingPlan(line: WorkloadLine, current: ModelPrice): { small: ModelPrice; share: number; steps: Steps } | null {
  const N = line.requestsPerMonth;
  const currentTier = tierOf(line.taskType, keyOf(current));
  const meetsNeed = currentTier !== null && RANK[currentTier] >= RANK[line.quality];
  const small = MODELS.find((m) => m.provider === current.provider && m.tier === 'small');
  const share = line.routingShare ?? ROUTING_DEFAULTS[line.taskType];
  if (!small || !meetsNeed || share <= 0 || !fits(small, line) || listCost(small, N, line) >= listCost(current, N, line)) return null;
  return { small, share, steps: pipeline([{ model: current, n: (1 - share) * N }, { model: small, n: share * N }], line) };
}

function optionsFor(line: WorkloadLine, current: ModelPrice): ModelOption[] {
  const currentKey = keyOf(current);
  const currentTier = tierOf(line.taskType, currentKey);
  const currentCost = pipeline([{ model: current, n: line.requestsPerMonth }], line).afterCaching;
  const candidates = MODELS.filter((m) => {
    const t = tierOf(line.taskType, keyOf(m));
    return keyOf(m) === currentKey || (t !== null && RANK[t] >= RANK[line.quality] && fits(m, line));
  });
  return candidates
    .map((m) => {
      const key = keyOf(m);
      const tier = tierOf(line.taskType, key);
      const monthlyCost = pipeline([{ model: m, n: line.requestsPerMonth }], line).afterCaching;
      const diff = monthlyCost - currentCost;
      const r = tier ? RANK[tier] : 0;
      const cr = currentTier ? RANK[currentTier] : 0;
      const tierWord = r > cr ? 'Higher' : r < cr ? 'Lower' : 'Same';
      const tradeOff = key === currentKey
        ? 'Current model'
        : `${tierWord} tier, ${money(diff)}/month ${diff <= 0 ? 'cheaper' : 'more'}`;
      return { model: key, tier, monthlyCost, tradeOff };
    })
    .sort((a, b) => a.monthlyCost - b.monthlyCost)
    .slice(0, 3);
}

export function calculateLine(line: WorkloadLine): LineResult {
  const current = validate(line);
  const N = line.requestsPerMonth;
  const current0 = listCost(current, N, line);

  let change: ModelChange = { kind: 'none' };
  let best = pipeline([{ model: current, n: N }], line);
  let alt: LineResult['routingAlternative'];

  if (line.quality !== 'frontier') {
    // Downgrade: the model that meets the quality need and costs least after batch and caching, so the pick matches the options table.
    for (const m of MODELS) {
      const t = tierOf(line.taskType, keyOf(m));
      if (t === null || RANK[t] < RANK[line.quality] || !fits(m, line)) continue;
      const steps = pipeline([{ model: m, n: N }], line);
      if (steps.afterCaching < best.afterCaching) {
        best = steps;
        change = { kind: 'downgrade', to: keyOf(m) };
      }
    }
    // Routing: the easy share goes to the same provider's small model; never combined with a downgrade.
    // Only from a model that meets the need: one already below it must not be sent lower still.
    const plan = routingPlan(line, current);
    if (plan) {
      alt = { small: keyOf(plan.small), share: plan.share, monthlyCost: plan.steps.afterCaching };
      if (plan.steps.afterCaching < best.afterCaching) {
        best = plan.steps;
        change = { kind: 'routing', small: keyOf(plan.small), share: plan.share };
      }
    }
  }

  const final = best.afterCaching * (1 - COMMITTED_DISCOUNT);
  const modelSaving = current0 - best.afterModel;
  return {
    lineId: line.id,
    currentModel: keyOf(current),
    change,
    cost: { current: current0, afterModel: best.afterModel, afterBatch: best.afterBatch, afterCaching: best.afterCaching, final },
    savings: {
      downgrade: change.kind === 'downgrade' ? modelSaving : 0,
      routing: change.kind === 'routing' ? modelSaving : 0,
      batch: best.afterModel - best.afterBatch,
      caching: best.afterBatch - best.afterCaching,
      committed: best.afterCaching - final,
    },
    reason: reasonFor(line, current, change),
    options: optionsFor(line, current),
    ...(change.kind !== 'routing' && alt ? { routingAlternative: alt } : {}),
  };
}

export function calculateReport(lines: WorkloadLine[]): Report {
  const results = lines.map(calculateLine);
  const byLever: LeverSavings = { downgrade: 0, routing: 0, batch: 0, caching: 0, committed: 0 };
  let currentMonthly = 0, optimisedMonthly = 0;
  for (const r of results) {
    currentMonthly += r.cost.current;
    optimisedMonthly += r.cost.final;
    for (const k of Object.keys(byLever) as (keyof LeverSavings)[]) byLever[k] += r.savings[k];
  }
  return { lines: results, currentMonthly, optimisedMonthly, annualSavings: (currentMonthly - optimisedMonthly) * 12, byLever };
}
