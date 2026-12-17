# PHASE 3 PLAN — Cost engine (Thu 17 Dec 2026)

**Status 17 Dec:** built. `lib/engine-types.ts`, `lib/tiers.ts`, `lib/engine.ts`, `tests/engine.test.ts` (7 planned engine tests + report totals + invalid input + tier sync); all pass.

Source: PLAN.md Phase 3, the brief PDF ("3. Cost engine", "4. Results page", TESTS.md), ARCHITECTURE.md section 2, RFC.md, PRICING_SOURCES.md, MODEL_TIERS.md, `lib/pricing.ts`. **DECIDE** = yours to pick. *(suggestion)* = mine, not from the brief.
All commands are PowerShell, run from `C:\Users\Admin\Desktop\credex-assignment`.

**Goal:** a tested, deterministic engine (no LLM).
**Done when:** 5+ engine tests (including the no-double-count one) pass locally and in CI.
**Why it matters:** the brief says cost calculation "must be deterministic code", and graders run the tests. Every number on the results page comes from here.

## What the brief requires (checked in the PDF)

- Per line: current monthly cost from published per-token prices; model downgrade (the cheapest models whose quality tier meets the requirement for that task type); prompt caching using each provider's real cache pricing; batch on the share that can wait; routing (a share of easy requests to a small model, "state your assumed split and why"); Meterline's flat 20% off list "and say so".
- "Levers interact: don't double-count. Caching savings on a model you've just recommended replacing are not real savings. Show the order in which you apply levers and why."
- Results need: current spend, optimised spend, annual savings; per line "current model and cost → recommended change → savings, with a one-sentence reason"; the top three model options per line (price, quality tier, trade-off); a chart of each lever's contribution (downgrade, caching, batch, routing).
- Tests: at least 5 on the cost engine, including one that proves levers aren't double-counted.

## Already decided (from RFC.md / ARCHITECTURE.md, not reopened here)

Lever order: **1)** routing OR downgrade (never both; frontier lines get neither) → **2)** batch on the deferrable share → **3)** caching on the repeated prefix, both priced on the model(s) from step 1 → **4)** 20% committed discount last. Routing defaults: classification 70%, summarisation 50%, chat 60%, RAG 30%, code 20%, agentic 10%. `cacheReadPerM: null` = no caching lever; `batchInputPerM: null` = no batch lever; `batchCacheStack: 'yes'` = cached input also gets the batch discount, otherwise it doesn't.

---

## Step 1 — Types (`lib/engine-types.ts`) *(suggestion: file name)*

```ts
export type TaskType = 'chat' | 'classification' | 'summarisation' | 'code' | 'rag' | 'agentic';
export type Quality = 'frontier' | 'good_enough' | 'cheapest';

export type WorkloadLine = {
  id: string;
  model: string;            // `${provider}/${id}` key into MODELS
  requestsPerMonth: number;
  inputTokens: number;      // average per request
  outputTokens: number;
  taskType: TaskType;
  quality: Quality;
  prefixShare: number;      // 0..1 of input that is a repeated prefix
  deferrableShare: number;  // 0..1 of requests that can wait 24h
  routingShare?: number;    // 0..1 override of the task default (slider, Phase 4)
};

export type ModelChange =
  | { kind: 'none' }
  | { kind: 'downgrade'; to: string }
  | { kind: 'routing'; small: string; share: number };

export type LineResult = {
  lineId: string;
  currentModel: string;
  change: ModelChange;
  cost: { current: number; afterModel: number; afterBatch: number; afterCaching: number; final: number }; // $/month
  savings: { downgrade: number; routing: number; batch: number; caching: number; committed: number };
  reason: string;           // one sentence
  options: { model: string; tier: Quality; monthlyCost: number; tradeOff: string }[]; // top 3
};

export type Report = {
  lines: LineResult[];
  currentMonthly: number;
  optimisedMonthly: number;
  annualSavings: number;    // (current - optimised) × 12
  byLever: LineResult['savings'];   // summed, for the chart
};
```

- **Why:** shared types let the form (Phase 4), the intake schema (Phase 5) and the tests agree on one shape.
- **DECIDED 17 Dec:** current cost assumes the visitor uses **no caching and no batch today** (the brief's story says these teams "don't use prompt caching or batch pricing"). Say so on the results page.

## Step 2 — Tiers in code (`lib/tiers.ts`)

- [ ] Encode MODEL_TIERS.md section 1 as `TIERS: Record<TaskType, Record<string, Quality | null>>`, keyed by the same `provider/id` as `MODELS`. `null` = not allowed for that task (agentic small models).
- [ ] Rank: `frontier = 3`, `good_enough = 2`, `cheapest = 1`. A model qualifies for a line if `rank(tier) >= rank(line.quality)`.
- [ ] Add a sync test: every model in `MODELS` has an entry for every task type (`null` counts). Catches a new model added to prices but not to tiers.
- **DECIDED 17 Dec:** Mistral Small 4 was missing from the **chat** and **code** rows; placed as `cheapest` (conservative). MODEL_TIERS.md is already updated.
- **Why:** the downgrade lever can only recommend what this table allows; it is the engine's quality guard.

## Step 3 — Formulas (`lib/engine.ts`, pure functions, no I/O)

Notation per line: `N` requests, `I` input tokens, `O` output tokens, `P = prefixShare × I` (prefix tokens), `R = I − P`, `d = deferrableShare`. Prices are per 1M tokens, so every cost is divided by 1,000,000.

**3a. List cost** of `n` requests on model `m`:
`list(m, n) = n × (I × m.input + O × m.output) / 1e6`
Current cost `C0 = list(current, N)`.

**3b. Step 1: downgrade OR routing (never both).** Skip both if `quality = 'frontier'` → `C1 = C0`.
- *Downgrade:* candidates = models that qualify (Step 2) **and** have `list(m, N) < C0`. Target = the one with the lowest full-pipeline cost (3e). Traffic: `[(target, N)]`.
- *Routing:* small model `s` = the current provider's `small` tier model, so the team keeps one vendor (**DECIDED 17 Dec**). Only if `list(s, N) < C0`. Share `k = routingShare ?? default[taskType]`. Traffic: `[(current, (1−k)N), (s, kN)]`. Routing ignores the tier table: the premise is that only the easy share moves.
- *Pick:* whichever of downgrade / routing / none gives the lowest full-pipeline cost (3e) (**DECIDED 17 Dec:** compare after batch and caching, since that is what the team will actually pay). Ties → none.
- `C1 = Σ list(m, n)` over the chosen traffic.

**3c. Step 2: batch**, per traffic portion `(m, n)`, if `m.batchInputPerM` is not null:
`nb = d × n` requests at batch prices, `ns = n − nb` at standard prices (no caching yet).
`C2 = Σ [ ns × (I × m.input + O × m.output) + nb × (I × m.batchIn + O × m.batchOut) ] / 1e6`. If batch is null, `nb = 0`.

**3d. Step 3: caching**, applied to each stream (standard and batch) separately, only if `m.cacheReadPerM` is not null:
- Writes per stream `W = min(n_stream, 8,760)` *(suggestion: one cache write every 5 minutes all month = 8,760; 5 minutes is Anthropic's default cache life, the shortest of our providers, so this never overstates savings)*.
- Standard stream input: `W × (P × cacheWrite + R × input) + (n − W) × (P × cacheRead + R × input)`.
- Batch stream: if `batchCacheStack = 'yes'`, use the same formula with cache prices scaled by `batchIn / input`; otherwise batch requests get **no** cache discount (Groq says so; Gemini and Mistral are unverified, so the conservative rule applies).
- Output cost is unchanged by caching. If caching would cost more than not caching for a stream (low volume, write surcharge), skip it for that stream.
- `C3` = total after batch and caching.
- **DECIDED 17 Dec: keep the 8,760-write rule** and say on the results page that caching needs steady traffic. Note: with this rule, a stream under ~8,760 requests/month gets **no** caching savings (every request is a write). Alternatives: per-provider cache life (needs a sourced number per provider, more data to maintain), or a fixed hit rate (an invented number).

**3e. Full-pipeline cost** of a traffic split = apply 3c then 3d. Used to pick in 3b and to rank options in 3g.

**3f. Step 4: committed discount.** `final = C3 × (1 − COMMITTED_DISCOUNT)` = `C3 × 0.8`.

**3g. Savings per lever** (each is the drop from the previous step, so they sum to the total and nothing is counted twice):
`downgrade or routing = C0 − C1`, `batch = C1 − C2`, `caching = C2 − C3`, `committed = C3 − final`. Check: `sum = C0 − final`.

**3h. Top-3 options:** all models that qualify for the line (including the current one), ranked by full-pipeline cost, first three. `tradeOff` (**DECIDED 17 Dec:** template): "Same tier, $X/month cheaper" / "Higher tier, costs $X more" / "Current model".

**3i. Reason** (**DECIDED 17 Dec:** templates, no LLM):
- downgrade: "{to} meets your {quality} need for {task} at {x}% lower list price."
- routing: "Sending the easy {k}% of {task} requests to {small} keeps the hard ones on {current}."
- none: "{current} is already the cheapest model that meets your {quality} need for {task}." (or "You asked to stay on a frontier model.")

**3j. Report:** sum lines; `annualSavings = (currentMonthly − optimisedMonthly) × 12`. Round only for display (Phase 4), never inside the engine.

- **Why:** each lever works on what is left after the previous one, which is exactly the brief's "don't double-count" rule; caching is priced on the new model, never the replaced one.

## Step 4 — Edge cases (handle and test)

| Case | Expected behaviour |
|---|---|
| 0 requests | All costs and savings 0, no NaN, no division by zero (the `x%` in reasons must guard against 0) |
| prefixShare = 1 (100%) | `R = 0`; all input is prefix; caching applies to all input tokens |
| deferrableShare = 1 | Standard stream is empty; batch stream gets the caching rule above |
| No batch price (DeepSeek) | `nb = 0`, batch saving 0 |
| No cache price (Mistral Small 4, Ministral 3B) | caching saving 0 |
| Already on the cheapest qualifying model | change `none`, downgrade 0, no more expensive model ever shown as savings |
| DeepSeek / Groq have no `mid` model | nothing in the engine depends on `mid`; routing uses `small`, which both have |
| Invalid input (negative numbers, share outside 0..1, unknown model) | throw an error; validation belongs to the form and intake (Phases 4–5), the engine refuses bad input |

## Step 5 — Tests (`tests/engine.test.ts`)

Shared line unless stated: 1,000 input tokens, 500 output tokens. Numbers below were hand-checked with a reference script (17 Dec) using `lib/pricing.ts` prices.

1. **Current cost.** Claude Opus 5.5, 10,000 requests, frontier, no prefix, no defer → `current = 140.00`, change `none`, `final = 112.00` (only the 20% committed discount: 28.00).
2. **Frontier keeps the model; batch + caching only.** Opus 5.5, 100,000 requests, frontier, prefix 0.8, defer 0.5 → `current 1400.00`, `afterBatch 1050.00`, `afterCaching 872.4576`, `final 697.96608`; downgrade and routing savings are 0.
3. **Downgrade picks the cheapest qualifying model.** Opus 5.5, chat, good enough, 10,000 requests, no prefix, no defer → change `downgrade` to `groq/openai/gpt-oss-120b`, `afterModel 6.85` (routing would give 58.10, so it is not chosen); Claude Haiku 5.5 is cheaper but not "good enough" for chat, so it must not be picked.
4. **No double-counting.** Same as test 3 but 100,000 requests, prefix 0.8, defer 0.5 → downgrade 1331.50, batch 17.125, caching 5.44368, committed 9.186264; the four savings sum to `current − final` = 1363.254944. Caching saving priced on Opus would have been 177.5424; the test asserts the engine reports 5.44368, not that.
5. **Routing wins when no cheaper qualifying model exists.** GPT-OSS 120B, chat, good enough, 10,000 requests → change `routing` (60% to `groq/openai/gpt-oss-20b`), `afterModel 4.84`, routing saving 2.01.
6. **Already cheapest.** Ministral 3 (3B), classification, cheapest that works, 10,000 requests, prefix 0.8 → change `none`, no cache price so caching 0, `final 1.20`; no option in the top 3 costs more than the current model while being shown as a saving.
7. **Zero requests.** Any model, 0 requests → every cost and saving is exactly 0.
8. **Groq batch does not stack with caching** *(optional, beyond the required 5)*: covered inside test 4 (GPT-OSS 120B is a Groq model with `batchCacheStack: 'no'`).

- **Why:** test 4 is the brief's required no-double-count test; tests 1–3 and 5–7 cover each lever and the edge cases above. Compare with `toBeCloseTo(x, 6)` because of floating point.
- Run:

```powershell
npm test
```
```powershell
npm run lint; npm run typecheck
```

## Step 6 — Log and commit

- [ ] Add the tests to TESTS.md later (Phase 7), or note them now *(suggestion: a short list now saves time later)*.
- [ ] BUILD_LOG.md entry for the day you finish (Hours worked / Shipped today / Learned / Stuck on / Tomorrow).
- [ ] Tick Phase 3 in PLAN.md.

```powershell
git status --short
```
```powershell
git add -A; git commit -m "feat: add deterministic cost engine with lever ordering and tests"; git push
```

- **Verify:** `gh run list --limit 1` shows success.

---

## End-of-phase checklist

1. [x] `lib/engine-types.ts`, `lib/tiers.ts`, `lib/engine.ts` exist; the engine imports prices only from `lib/pricing.ts`.
2. [x] Mistral Small 4 placed in chat and code (MODEL_TIERS.md and `lib/tiers.ts` agree).
3. [x] 5+ engine tests including no-double-count; tier sync test.
4. [x] Lint, type-check, tests and CI green.
5. [x] BUILD_LOG.md entry added; commit pushed.

## Could block Phase 4 (form and results)

- The 8,760-write caching rule hides caching savings on small lines; if you change it, test 2's and 4's numbers change.
- Model keys (`provider/id`) must be what the form's dropdown stores; renaming later breaks saved form state.
- Results "efficient setup" band (< $50/month or already efficient) needs a definition; the engine can supply `optimisedMonthly` and per-line `change.kind`, but the wording is a Phase 4 DECIDE.
- Top-3 and reason templates are plain text now; the results page may need structured fields instead.
- If routing should use a different small model (cheapest overall instead of same provider), decide before building the UI, because the reason text changes.
