# Build log

## Day 1 — 2026-12-16
**Hours worked:** X
**Shipped today:** Live on Vercel Hobby (https://credex-assignment-black.vercel.app, auto-deploys from GitHub on push), Next.js + TypeScript scaffold in the existing repo, Vitest placeholder test, GitHub Actions CI (lint, type-check, test) green on main, Phase 1 plan, draft RFC.
**Learned:** The scaffold pins `@types/node` to 20, which blocks Vitest; moved it to 24 to match Node 24. A fresh CI checkout has no generated Next route types, so the type-check script runs `next typegen` first.
**Stuck on:** TODO
**Tomorrow:** Phase 2 — collect prices from 6+ providers, write PRICING_SOURCES.md, finish MODEL_TIERS.md.
