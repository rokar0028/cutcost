# Build log

## Day 1 -- 2026-12-16
**Hours worked:** about 3
**Shipped today:** Live on Vercel Hobby (https://credex-assignment-black.vercel.app, auto-deploys from GitHub on push), Next.js + TypeScript scaffold in the existing repo, Vitest placeholder test, GitHub Actions CI (lint, type-check, test) green on main, Phase 1 plan, draft RFC.
**Learned:** The scaffold pins `@types/node` to 20, which blocks Vitest; moved it to 24 to match Node 24. A fresh CI checkout has no generated Next route types, so the type-check script runs `next typegen` first.
**Stuck on:** `vercel git connect` failed until the Vercel GitHub app was given access to the private repo. Customer outreach is not sent yet: I could not find verified founder contacts online.
**Tomorrow:** Phase 2 — collect prices from 6+ providers, write PRICING_SOURCES.md, finish MODEL_TIERS.md.

## Day 2 -- 2026-12-17
**Hours worked:** about 3
**Shipped today:** Phase 2: PRICING_SOURCES.md (6 providers, 16 models, official URLs, batch/cache stacking per provider), `lib/pricing.ts` price data with a sourcing test, MODEL_TIERS.md tiers per task type, RouteLLM and SWE-Dev numbers checked against the papers. Groq chosen as the hosted open-weight provider. Phase 3: deterministic cost engine (`lib/engine.ts`) with lever order routing-or-downgrade → batch → caching → 20% committed, quality tiers in code (`lib/tiers.ts`), 10 engine tests including the no-double-count one. Neon project and Resend sending-only API key created through the Claude connectors; `DATABASE_URL` and `RESEND_API_KEY` stored in `.env.local` and Vercel only; `.env.example` with the three variable names.
**Learned:** The SWE-Dev numbers in the blog I had cited (7B ≈23%, 32B ≈37%) do not match the paper (25.74% vs 43.64% Pass@1 easy), so secondary sources need checking. Providers disagree on whether batch and caching stack: Anthropic says yes, Groq says no, Gemini's pages contradict each other. Llama on Groq has no public price. Caching on a replaced model is the classic double-count: on one test line it would have shown $177.54 of savings instead of the real $5.44. `.gitignore` had a blanket `.env*` rule that also hid `.env.example`, so it needs an explicit `!.env.example` exception.
**Stuck on:** DeepSeek and Groq only sell two priced models each, not three. Gemini API key not created yet. Customer outreach still not sent.
**Tomorrow:** Phase 4 — workload form, calculate route and results page.

## Day 3 -- 2026-12-18
**Hours worked:** about 4
**Shipped today:** Phase 4: workload form on the home page (several lines, every field, saved in the browser across reloads, field-level errors, routing slider labelled as an assumption); `POST /api/calculate` validates with one zod schema, runs the engine and saves the report to a Neon `reports` table with no personal data; public results page `/r/[id]` with headline numbers, per-line change and reason, top-3 options, lever chart in engine order, assumptions, and the three bands (Meterline over $1,000/month, honest "already lean" under $50 or under 5% saved before the committed discount). LANDING_COPY.md drafted with the mocked block labelled. 14 new tests (26 total). Pitch deck for the demo.
**Learned:** With `cacheComponents` on, a page that reads `params` or the database must do it inside `<Suspense>`. A form restored from `localStorage` should use React's `use(browser())` so the server never renders a different form. Because the 20% committed discount always saves something, "under $50" alone would tell big, already-optimal teams they are wasting money, so "already efficient" needed its own rule.
**Stuck on:** Customer outreach still not sent, so no conversation yet. Email capture is shown but disabled until the Phase 6 lead route has rate limiting.
**Tomorrow:** Phase 5 — plain-English intake with Gemini, schema validation, fallback, rate limits and daily cap.

## Day 4 -- 2026-12-19
**Hours worked:** about 1
**Shipped today:** Wrote the Phase 6 plan (lead capture, sharing, quality checks, remaining documents). The Phase 5 code (AI intake, per-IP limits, daily cap) was committed on the evening of 18 Dec, after the Day 3 entry above was written.
**Learned:** Nothing new built today; the plan sets out the 14 decisions Phase 6 needs (lead limits, who gets the call offer, how long leads are kept) so they can be made before the code.
**Stuck on:** Customer outreach still not sent, so no conversation yet.
**Tomorrow:** Phase 6, starting with the lead route and sharing.

## Day 5 -- 2026-12-20
**Hours worked:** 0 — other commitments kept me away from the project
**Shipped today:** Nothing; no commits on this day.
**Learned:** With no commits today, a commit on 21 Dec was needed to reach 5 commit days, and all of Phase 6 had to fit into that one day.
**Stuck on:** Customer outreach was still not done.
**Tomorrow:** Build Phase 6 and finish every required file in one day.

## Day 6 -- 2026-12-21
**Hours worked:** about 6
**Shipped today:** Phase 6: lead capture (`POST /api/lead`, 5 per IP per hour, 50 report emails a day, fails closed, leads in their own table), report email through Resend, shareable `/r/[id]` page with link preview, share image and a 404 page. Wrote GTM.md, UNIT_ECONOMICS.md, METRICS.md, TESTS.md, README.md with screenshots, RETRO.md and CUSTOMER_CONVERSATIONS.md. Fixed the intake so values the description never states are always marked "AI guess". Ran a bug check and fixed six problems: the form button stuck on "Calculating…" after a report, no caching saving below a provider's minimum prefix, long-prompt prices (Haiku 5.5 over 100k, OpenAI over 272k), batch used only when it beats caching, no routing from a model below the quality need, and the undo button deleting a new line. Re-read all 16 prices from the provider pages. Made the GitHub repo public. Updated the RFC. In the evening: ran about 70 checks against the live site (EVAL_REPORT.md), then fixed what they found: a note when the AI maps a model we don't price, a warning when a prompt is too big for its model, a real 404 for unknown reports, `robots.txt` and `noindex`, and one retry when Gemini answers 503 or 429. A second bug hunt found six more; fixed the recommendation sometimes disagreeing with its own options table, the form opening on a sample workload, and the AI answer overwriting edits made while it loaded. Also added deletion of leads and reports after 12 months, a "this is my own email" box on the lead form (not real verification), giving back the email slot when a send fails, and a line on each workload showing what keeping your model and routing only the easy requests would cost. Recorded a captioned demo video of the live site. Tests grew from 83 to 141.
**Learned:** Next.js keeps the home page alive when you navigate away, so state like "Calculating…" carries over unless it is reset. Providers have cache minimums and long-prompt prices that a simple calculator misses. The intake prompt skipped the repeated-prefix guess in 8 of 8 live runs, so code now decides what to mark.
**Stuck on:** Only subscription users to talk to, not teams paying per token, so CUSTOMER_CONVERSATIONS.md is thin and says so. Report emails still reach only the account owner (no verified domain), so the "own email" box is a statement, not proof, and real email confirmation is not possible yet.
**Tomorrow:** Nothing: submit the Google Form before 11:59 PM IST today.

