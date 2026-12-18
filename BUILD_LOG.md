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

## Day 3 — 2026-12-18
**Hours worked:** X
**Shipped today:** Phase 4: workload form on the home page (several lines, every field, saved in the browser across reloads, field-level errors, routing slider labelled as an assumption); `POST /api/calculate` validates with one zod schema, runs the engine and saves the report to a Neon `reports` table with no personal data; public results page `/r/[id]` with headline numbers, per-line change and reason, top-3 options, lever chart in engine order, assumptions, and the three bands (Meterline over $1,000/month, honest "already lean" under $50 or under 5% saved before the committed discount). LANDING_COPY.md drafted with the mocked block labelled. 14 new tests (26 total). Pitch deck for the demo.
**Learned:** With `cacheComponents` on, a page that reads `params` or the database must do it inside `<Suspense>`. A form restored from `localStorage` should use React's `use(browser())` so the server never renders a different form. Because the 20% committed discount always saves something, "under $50" alone would tell big, already-optimal teams they are wasting money, so "already efficient" needed its own rule.
**Stuck on:** Customer outreach still not sent, so no conversation yet. Email capture is shown but disabled until the Phase 6 lead route has rate limiting.
**Tomorrow:** Phase 5 — plain-English intake with Gemini, schema validation, fallback, rate limits and daily cap.
