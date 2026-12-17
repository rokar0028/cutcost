# Build log

## Day 1 — 2026-12-16
**Hours worked:** X
**Shipped today:** Live on Vercel Hobby (https://credex-assignment-black.vercel.app, auto-deploys from GitHub on push), Next.js + TypeScript scaffold in the existing repo, Vitest placeholder test, GitHub Actions CI (lint, type-check, test) green on main, Phase 1 plan, draft RFC.
**Learned:** The scaffold pins `@types/node` to 20, which blocks Vitest; moved it to 24 to match Node 24. A fresh CI checkout has no generated Next route types, so the type-check script runs `next typegen` first.
**Stuck on:** `vercel git connect` failed until the Vercel GitHub app was given access to the private repo. Customer outreach is not sent yet: I could not find verified founder contacts online.
**Tomorrow:** Phase 2 — collect prices from 6+ providers, write PRICING_SOURCES.md, finish MODEL_TIERS.md.

## Day 2 — 2026-12-17
**Hours worked:** X
**Shipped today:** Neon project and Resend sending-only API key created through the Claude connectors; `DATABASE_URL` and `RESEND_API_KEY` stored in `.env.local` and Vercel only; `.env.example` with the three variable names.
**Learned:** `.gitignore` had a blanket `.env*` rule that also hid `.env.example`, so it needs an explicit `!.env.example` exception.
**Stuck on:** Gemini API key not created yet. Customer outreach still not sent.
**Tomorrow:** Phase 2 — collect prices from 6+ providers, write PRICING_SOURCES.md, finish MODEL_TIERS.md.
