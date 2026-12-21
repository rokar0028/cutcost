# Pricing sources

Every price the cost engine uses, with the official page it came from and the date it was checked. All prices are USD per 1M tokens, standard (synchronous) tier, from the provider's own pricing page. The same numbers live in `lib/pricing.ts`; this file is the source of truth.

Rules used throughout:
- **Current models only**, as listed on each provider's pricing page on the check date. Three per provider (flagship, mid-tier, smallest) where the provider sells three.
- **Cache write**: the price of the first request that stores a prefix. Where a provider charges no write fee, the write is billed at the normal input price.
- **Not published** means the provider's page gives no price; the engine then skips that lever for that model. Nothing here is copied from third-party sites.
- **Derived** means the per-model number is not printed in a table but follows from a multiplier the provider states (for example "50% off"); the multiplier and its source are given.
- Regional or data-residency surcharges, priority/fast tiers and storage fees are out of scope.

Meterline committed-capacity discount: **flat 20% off list price**. This is an assumption the brief tells us to use, not a published price.

---

## OpenAI

- gpt-6.3-astra (flagship): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- gpt-6.2-sol (mid-tier): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- gpt-6-luna (smallest): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-21
- Prompt caching: read $0.40 / $0.10 / $0.01 (astra / sol / luna), from the pricing table's cached-input column. Write $10.00 / $2.50 / $0.125, derived from the caching guide's 1.25× input rate for the default 30-minute cache — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-21
- Batch: input $4.00 / output $20.00, input $1.00 / output $5.00, input $0.05 / output $0.25 (astra / sol / luna), from the pricing page's Batch table; the Batch guide states a "50% cost discount" — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-21
- Batch + caching: **stack (inferred)**. The Batch table lists its own cached-input rates at half the standard cached rate (e.g. astra $0.20 vs $0.40). Neither guide states it in words. — https://developers.openai.com/api/docs/pricing — checked 2026-12-21

## Anthropic

- Claude Opus 5.5 (flagship): input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Claude Sonnet 5.5 (mid-tier): input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Claude Haiku 5.5 (smallest): input $0.10 / output $0.50 per 1M tokens, prompts up to 100,000 tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Prompt caching: write $5 / $2.50 / $0.125 (5-minute cache), read $0.20 / $0.10 / $0.01 (Opus 5.5 / Sonnet 5.5 / Haiku 5.5) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Batch: input $2 / output $10, input $1 / output $5, input $0.05 / output $0.25 ("a 50 percent discount on both input and output tokens") — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Batch + caching: **stack (stated)**. The page says "Batch API and prompt caching discounts can be combined." — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-21
- Note: Haiku 5.5 prompts over 100,000 tokens pay $0.50 / $2.50. The engine switches to this rate above 100,000 tokens (see the context table below). Fable/Mythos models are priced higher but have limited availability, so Opus 5.5 is used as the flagship (the page's own advice starts with Opus 5.5).

## Google (Gemini)

- gemini-4-carbon (flagship, "Our most capable reasoning model"): input $4.00 / output $20.00 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-21
- gemini-3.8-flash (mid-tier, "Our most intelligent Flash model"): input $0.75 / output $3.75 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-21
- gemini-2.5-flash-lite (smallest, "A small and cost effective model"): input $0.10 / output $0.40 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-21
- Context caching (implicit): read $0.20 / $0.075 / $0.01 (carbon / 3.8 flash / 2.5 flash-lite); no write fee, so writes bill at the input price — https://aistudio.google.com/docs/caching — checked 2026-12-21
- Batch: input $2.00 / output $10.00, input $0.375 / output $1.875, input $0.05 / output $0.20 ("priced at 50% of the standard interactive API cost") — https://aistudio.google.com/docs/batch-api — checked 2026-12-21
- Batch + caching: **unverified**. The pricing table lists lower batch caching prices, but the batch page says a cache hit inside a batch pays "the standard context caching rates". The engine treats them as **not stacking** (the conservative reading). — https://aistudio.google.com/docs/batch-api — checked 2026-12-21
- Note: gemini-3.8-flash doubles to $1.50 / $7.50 (cache $0.15) on 1 Jan 2027, per the same page. From 12 Jan 2027, Gemini 4 cache writes cost 1.25× input. Both changes fall after the submission date and are not modelled.
- To re-check by hand: the gemini-2.5-flash-lite row sat in the part of the page that was summarised rather than read word for word.

## Mistral

- Mistral Large 4 (flagship; FAQ: "For most tasks and coding"): input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-21
- Mistral Small 4 (mid-tier; FAQ: "For cost-sensitive projects"): input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-21
- Ministral 3 (3B) (smallest): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-21
- Prompt caching: read $0.07 for Large 4 (from the table). Small 4 and Ministral 3 (3B) show "-" in the cached column: **not published**, so the engine applies no caching lever to them. No write fee is published, so writes bill at the input price. — https://docs.mistral.ai/inference/conversations/advanced/prompt-caching — checked 2026-12-21
- Batch: input $0.35 / output $1.05, input $0.075 / output $0.30, input $0.05 / output $0.05, **derived** from "Run asynchronous inference on large workloads at a 50% discount" (the per-model Batch tab could not be read) — https://docs.mistral.ai/inference/batch-processing — checked 2026-12-21
- Batch + caching: **unverified**, not stated on either page. Engine treats as not stacking.
- Note: Magistral Medium ($2 / $5) is priced higher than Large 4 but is a reasoning model; Large 4 is the page's own recommendation for most tasks.

## DeepSeek

- deepseek-v4-pro (flagship): input $1.32 (cache miss) / output $3.96 per 1M tokens, peak hours — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
- deepseek-flash (smallest; served by DeepSeek-V4.1-Flash-1214): input $0.30 (cache miss) / output $1.20 per 1M tokens, peak hours — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
- Prompt caching: read (cache hit) $0.044 / $0.006 (pro / flash); writes bill at the cache-miss input price — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-21
- Batch: **not published**.
- Batch + caching: not applicable.
- Note: DeepSeek sells **two** current models, so there is no separate mid-tier. Off-peak rates are half the peak rates (peak = 01:00–04:00 and 06:00–10:00 UTC, Mon–Fri). The engine uses **peak** prices so savings are not overstated; off-peak is not modelled as a lever.

## Groq (hosted open-weight)

- openai/gpt-oss-120b (flagship): input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-21
- openai/gpt-oss-20b (smallest): input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-21
- Prompt caching: read $0.165 / $0.085, **derived** from "There is a 50% discount for cached input tokens"; "provided at no additional cost", so writes bill at the input price — https://console.groq.com/docs/prompt-caching — checked 2026-12-21
- Batch: input $0.165 / output $0.355, input $0.085 / output $0.18, **derived** from "50% cost discount compared to synchronous APIs" — https://console.groq.com/docs/batch — checked 2026-12-21
- Batch + caching: **do not stack (stated)**. "The batch discount does not stack with prompt caching discounts." — https://console.groq.com/docs/batch — checked 2026-12-21
- Note: Llama models on Groq show "Contact Sales" with no public price, so they are excluded. Only two open-weight models have public prices. Qwen3.8-27B ($0.80 / $4.00) is also listed, but the page does not say it is open-weight, so it is left out.

---

## Prompt limits (added 21 Dec after a bug check)

The engine also uses three per-model limits. Each was read from the provider's own page on 21 Dec 2026.

| Provider | Minimum cacheable prefix | Context the engine allows | Long-prompt price |
|---|---|---|---|
| OpenAI (all three) | 1,024 tokens (prompt-caching guide; stated for "GPT-5.6 and later", applied to GPT-6 models by inference) | 922,000 (max input, model pages) | Above 272,000 input tokens: input and cache ×2, output ×1.5 |
| Anthropic (all three) | 512 tokens | 1,000,000 | Haiku 5.5 only: above 100,000 tokens, input, cache and output ×5. Opus and Sonnet: none |
| Google (all three) | 4,096 tokens for Carbon and 3.8 Flash. 2.5 Flash-Lite has no row; the page's limitations say "2,048 tokens on Gemini 2.5 models", so 2,048 is used | 1,048,576 | None found |
| Mistral | 64 tokens ("Prompts with fewer than 64 tokens don't have cache hits") | Large 4: 1,000,000. Small 4 and Ministral 3: 256,000 | None found |
| DeepSeek | No minimum stated, so 0 | 1,000,000 | None found (only peak/off-peak) |
| Groq | Page says "128 to 1024 tokens depending on the specific model"; per-model value not given, so 1,024 is used (the safe end) | 131,072 | None found |

A model that can't hold a line's input plus output is never suggested for it. A repeated prefix shorter than the minimum gets no caching saving. Batch is used for a line only when it costs less than caching alone, which matters where the two don't stack.

## Gaps (honest list)

- Cache minimums for GPT-6 models and each Groq model are not stated per model (re-checked 21 Dec; Groq's page gives only "128 to 1024 tokens depending on the specific model"). The values above are the conservative reading. Gemini 2.5 Flash-Lite uses the page's general 2.5 figure.
- All prices were re-read from the provider pages on 21 Dec 2026 and matched. Not re-read: Mistral's per-model batch tab and DeepSeek's batch (the page doesn't mention one). Groq's model pages show cached input rounded to $0.17 / $0.09; the engine keeps the exact halves.
- Gemini 2.5 Flash-Lite is now "limited to users who have actively used" it; new projects are pointed to newer models. The engine still lists it, so a visitor on a new Google project may not be able to switch to it.
- Gemini 3.8 Flash from 1 Jan 2027 also changes cache read ($0.15) and batch ($0.75 / $3.75), not only input and output.

- DeepSeek and Groq have two current priced models each, not three.
- OpenAI cache-write prices, all Groq cache/batch prices and Mistral batch prices are derived from stated multipliers, not read from a per-model table.
- Batch + caching stacking is unverified for Gemini and Mistral; the engine does not stack them there.
- Prices were collected on 2026-12-17 and should be re-checked before submission (21 Dec 2026).
