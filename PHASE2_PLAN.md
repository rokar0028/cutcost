# PHASE 2 PLAN — Prices and model tiers (Thu 17 Dec 2026)

**Status 17 Dec:** steps 1–7 done. Open: Groq and DeepSeek have 2 priced models each; Gemini/Mistral batch+cache stacking unverified (engine does not stack); tier placements rest on provider docs, re-check against a public leaderboard; spot-check prices by hand before submitting.

Source: PLAN.md Phase 2 + the brief PDF (pages 2–3, 6). Anything marked **DECIDE** is yours to pick. Anything marked *(suggestion)* is mine, not a fact from the brief.
All commands are PowerShell, run from `C:\Users\Admin\Desktop\credex-assignment`.

**Goal:** every number the cost engine uses is sourced.
**Done when:** no price or tier lacks a source; `npm test` and CI are green.
**Why it matters:** the brief says "we spot-check" and "every price must trace to an official pricing page". A wrong or unsourced price loses points in the engine and in these two files.

## What the brief requires (checked in the PDF)

- 6+ providers: OpenAI, Anthropic, Google (Gemini), Mistral, DeepSeek, and at least one open-weight model on a hosted provider (brief examples: Llama on Groq or Together).
- Per provider: **flagship, mid-tier and smallest** model.
- Prices must come from each provider's **official** pricing page (not blogs or aggregators), each with the URL and the date you checked.
- Caching uses "each provider's real cache pricing". Batch applies to the share that can wait up to 24h.
- MODEL_TIERS.md: quality tiers **per task type**, a public benchmark / leaderboard / provider doc link for **each placement**, and a note on where you used judgment.
- PRICING_SOURCES.md format (brief, p6–7):
  `## <Provider>` then `- <model>: input $X / output $Y per 1M tokens — <pricing URL> — checked YYYY-MM-DD` and `- Prompt caching: write $X / read $Y per 1M tokens — <URL> — checked YYYY-MM-DD`.

---

## Step 1 — Choose the 6th provider (open-weight)

- [x] **DECIDED 17 Dec: Groq.** Public prices (checked 17 Dec, verify yourself on the page): gpt-oss-120b $0.33/$0.71, gpt-oss-20b $0.17/$0.36; Llama models show ContactSales (no public price). Batch 50% and caching 50% off cached input are published; the batch page says they do not stack. Open: third tier (Qwen3.8-27B, open-weight status unconfirmed, or two tiers).
- [x] ~~DECIDE: hosted open-weight provider.~~ Options: Groq, Together AI (both named in the brief), Fireworks *(suggestion, not in the brief)*. *(suggestion)* Pick the one whose pricing page lists all three Llama-size tiers plus batch/cache prices; check this on the page before choosing. Write the choice in RFC.md's decision log later.
- **Why:** the brief only says "at least one"; the provider with the clearest public price table saves you hours in Step 2.

## Step 2 — Collect prices (do this on the official pages only)

- [x] **DECIDE: which 3 models per provider** (flagship, mid, smallest). Rule *(suggestion)*: use the provider's own naming and "current" models listed on its pricing page today; skip deprecated models. The brief says "current models as of your submission week".
- [x] For each of the 18+ models, copy from the official page into a scratch note (not the repo yet): input $/1M, output $/1M, cache write $/1M, cache read $/1M, batch input/output $/1M, URL, today's date.
- [x] Where a price is **not published** (e.g. a provider has no batch API or no cache pricing), write `not published` — never guess or copy from a third-party site.
- [x] Where a model has tiered prices (e.g. by prompt length), write down which tier you use and say so in PRICING_SOURCES.md. **DECIDE** the rule *(suggestion)*: use the standard / shortest-context price and note it.
- **Why:** the engine multiplies these numbers by millions of requests; one wrong digit shows as thousands of dollars of wrong savings.
- **Verify:** every row has a URL on the provider's own domain and a date of 17 Dec 2026.

## Step 3 — Check whether batch and caching stack, per provider

- [x] For each provider, read its batch and caching docs (the official pages, not blogs) and answer: if a request is both batched and its prefix is cached, is the cache price still applied under the batch discount?
- [x] Record per provider: `stack: yes | no | unverified`, with the quoted sentence and URL. If the docs are silent, mark `unverified` and **DECIDE** the engine's behaviour *(suggestion)*: treat as "no stack" (the conservative choice, avoids overstating savings) and say so in the results.
- **Why:** the brief says "don't double-count"; wrongly stacking two discounts overstates savings, and RFC.md open question 7 is exactly this.

## Step 4 — Write PRICING_SOURCES.md

- [x] Create `PRICING_SOURCES.md` in the brief's format (above). Add one `Batch:` line and one `Stacking:` line per provider, each with URL and date. Add a short note on the rules you chose in Step 2 (context tiers, `not published`).
- [x] Add the Meterline line: "Committed capacity: flat 20% off list price — assumption from the brief" so every engine number is traced.
- **Verify:** open 3 random links; the price on the page matches the file. Count: 6 provider sections, 3 models each.

## Step 5 — Price data in the app

Phase 3's engine will import this file, so shape it now.

- [x] Create `lib/pricing.ts` *(suggestion: `lib/` at repo root; `@/*` already maps to the root in tsconfig.json)*. Proposed schema *(suggestion)*:

```ts
export type Tier = 'flagship' | 'mid' | 'small';
export type Stacking = 'yes' | 'no' | 'unverified';

export type ModelPrice = {
  provider: string;            // 'openai'
  id: string;                  // API model id
  name: string;                // display name
  tier: Tier;                  // within its provider
  inputPerM: number;           // USD per 1M tokens
  outputPerM: number;
  cacheWritePerM: number | null;   // null = not published
  cacheReadPerM: number | null;
  batchInputPerM: number | null;
  batchOutputPerM: number | null;
  batchCacheStack: Stacking;
  sourceUrl: string;           // official pricing page
  checkedAt: string;           // 'YYYY-MM-DD'
};

export const MODELS: ModelPrice[] = [ /* ... */ ];
```

- [x] Fill `MODELS` from PRICING_SOURCES.md (same numbers; the markdown is the source of truth).
- [x] Add one test, `tests/pricing.test.ts`: every model has `https://` `sourceUrl`, `checkedAt` matching `YYYY-MM-DD`, `inputPerM > 0`, `outputPerM > 0`; there are 6+ distinct providers with 3 tiers each; no duplicate `provider + id`.
- [x] Run:

```powershell
npm run lint; npm run typecheck; npm test
```

- **Why:** the test catches typos and missing sources before the engine builds on them. It is not one of the 8 required tests, so list it in TESTS.md only if you want.
- **Verify:** all three commands exit clean. No Next.js APIs are involved, so the Next docs are not needed for this step; if you add the data to an App Router route later, read `node_modules/next/dist/docs/` first (see AGENTS.md).

## Step 6 — Finish MODEL_TIERS.md

Quality tiers decide which models the engine may recommend. The brief wants a source for each placement.

- [x] **DECIDE: tier labels** *(suggestion)*: 3 tiers per task type — `frontier`, `good enough`, `cheapest that works` — to match the quality-requirement options in the form. Each placement of each of your 18+ models, per task type (chat, classification/extraction, summarisation, code, RAG/Q&A, agentic), needs a link.
- [x] Find one public source per task type *(suggestions of where to look, not verified)*: a public leaderboard or the provider's own model-card/docs. Prefer one source that ranks many models, so you do not need 100+ links.
- [x] Mark every placement where the source does not directly cover that task type as **judgment**, with one line of reasoning. RAG already has no direct benchmark (see the existing table).
- [x] Clear the existing "To verify before submitting" list:
  - RouteLLM: open the paper (https://arxiv.org/pdf/2406.18665) and check the ~13% to the strong model and ~95% quality figures against its results table. Fix the numbers or the wording if they differ.
  - SWE-Dev (7B ≈23% vs 32B ≈37%): find the original benchmark paper, check the numbers, and replace the blog link with the paper link.
  - ByteByteGo "60–85% easy traffic": keep as context only, or delete.
- [x] Rewrite the "research notes" parts in your own words (the file says "draft — research notes").
- **Verify:** no table row without a link or the word `judgment`; the three "To verify" items are resolved or clearly marked unverified.

## Step 7 — Log and commit

- [x] Add a BUILD_LOG.md entry for 17 Dec in the existing format (Hours worked / Shipped today / Learned / Stuck on / Tomorrow). Hours worked is yours to fill in.
- [x] Tick the Phase 2 boxes in PLAN.md and any answered open questions in RFC.md section 9 (stacking, RouteLLM/SWE-Dev).

```powershell
git status --short
```
```powershell
git add -A; git commit -m "docs: add pricing sources and model tiers"; git push
```

- **Verify:** `gh run list --limit 1` shows success; `git show --stat HEAD` lists no `.env*` file.

---

## End-of-phase checklist

1. [~] 6+ providers, 3 tiers each, every price has an official URL and a date. *(6 providers, URLs and dates done; DeepSeek and Groq have only 2 priced models each.)*
2. [x] Batch/cache stacking recorded per provider (yes / no / unverified, with a source).
3. [x] `PRICING_SOURCES.md` matches the brief's format; `lib/pricing.ts` matches the markdown.
4. [x] `MODEL_TIERS.md`: every placement has a source or `judgment`; RouteLLM and SWE-Dev checked.
5. [x] Lint, type-check, tests and CI green.
6. [x] BUILD_LOG.md entry added; commit pushed.

## Could block Phase 3 (cost engine)

- A provider with no published cache or batch price: the engine must handle `null`, so decide the behaviour now (no lever for that model).
- Stacking marked `unverified` for several providers: the engine needs one rule (the conservative one) and the results page should say so.
- Context-length price tiers: the engine takes one price per model, so the rule from Step 2 must be written down.
- Models renamed or repriced between today and submission: re-check the `checkedAt` dates in Phase 7.
- Tier placements without sources: the "downgrade" lever cannot be defended without them.
