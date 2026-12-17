# Build log

## Day 1 — 2026-12-16
**Hours worked:** X
**Shipped today:** Live on Vercel Hobby (https://credex-assignment-black.vercel.app, auto-deploys from GitHub on push), Next.js + TypeScript scaffold in the existing repo, Vitest placeholder test, GitHub Actions CI (lint, type-check, test) green on main, Phase 1 plan, draft RFC.
**Learned:** The scaffold pins `@types/node` to 20, which blocks Vitest; moved it to 24 to match Node 24. A fresh CI checkout has no generated Next route types, so the type-check script runs `next typegen` first.
**Stuck on:** `vercel git connect` failed until the Vercel GitHub app was given access to the private repo. Customer outreach is not sent yet: I could not find verified founder contacts online.
**Tomorrow:** Phase 2 — collect prices from 6+ providers, write PRICING_SOURCES.md, finish MODEL_TIERS.md.

## Day 2 — 2026-12-17
**Hours worked:** X
**Shipped today:** Phase 2: PRICING_SOURCES.md (6 providers, 16 models, official URLs, batch/cache stacking per provider), `lib/pricing.ts` price data with a sourcing test, MODEL_TIERS.md tiers per task type, RouteLLM and SWE-Dev numbers checked against the papers. Groq chosen as the hosted open-weight provider. Phase 3: deterministic cost engine (`lib/engine.ts`) with lever order routing-or-downgrade → batch → caching → 20% committed, quality tiers in code (`lib/tiers.ts`), 10 engine tests including the no-double-count one. Neon project and Resend sending-only API key created through the Claude connectors; `DATABASE_URL` and `RESEND_API_KEY` stored in `.env.local` and Vercel only; `.env.example` with the three variable names.
**Learned:** The SWE-Dev numbers in the blog I had cited (7B ≈23%, 32B ≈37%) do not match the paper (25.74% vs 43.64% Pass@1 easy), so secondary sources need checking. Providers disagree on whether batch and caching stack: Anthropic says yes, Groq says no, Gemini's pages contradict each other. Llama on Groq has no public price. Caching on a replaced model is the classic double-count: on one test line it would have shown $177.54 of savings instead of the real $5.44. `.gitignore` had a blanket `.env*` rule that also hid `.env.example`, so it needs an explicit `!.env.example` exception.
**Stuck on:** DeepSeek and Groq only sell two priced models each, not three. Gemini API key not created yet. Customer outreach still not sent.
**Tomorrow:** Phase 4 — workload form, calculate route and results page.
