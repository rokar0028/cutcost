# PLAN — CutCost (private working checklist, not graded)

Deadline: **21 Dec 2026, 11:59 PM IST**. Late = not reviewed.
Commits needed on **at least 5 distinct days** out of 16–21 Dec. Commit at the end of every working day, even mid-phase.

DECIDE: Day 1 of BUILD_LOG.md = 15 Dec (Hours worked: 0, with reason) or 16 Dec.

Order rule: risky and slow first (deploy, prices, engine, customer outreach), polish last. MVP before bonus.
Every working day: add a BUILD_LOG.md entry (Hours worked / Shipped today / Learned / Stuck on / Tomorrow).

| Phase | Name | Target date |
|---|---|---|
| 1 | Foundation and outreach | Wed 16 Dec |
| 2 | Prices and model tiers | Thu 17 Dec (morning) |
| 3 | Cost engine | Thu 17 Dec |
| 4 | Input form and results | Fri 18 Dec |
| 5 | AI intake and abuse protection | Sat 19 Dec |
| 6 | Leads, sharing and quality | Sun 20 Dec |
| 7 | Docs, final checks and submit | Mon 21 Dec |

---

## Phase 1 — Foundation and outreach (Wed 16 Dec)

**Goal:** repo exists, empty app deploys live, CI runs, outreach started.

- [ ] DECIDE: who the 3 customer conversations are with. Send outreach today; replies take time.
- [ ] DECIDE: how I work with AI coding tools (note it now for RETRO.md question 4).
- [ ] Create public GitHub repo; `git init`; first commit today.
- [ ] Scaffold Next.js + TypeScript app.
- [ ] Add `.github/workflows/ci.yml`: lint, type-check, tests on every push to main (one placeholder test so it goes green).
- [x] Deploy to Vercel Hobby; confirm the live URL opens.
- [ ] Create Neon, Resend and Gemini API accounts; keys only in server environment variables.
- [ ] Move existing ARCHITECTURE.md and MODEL_TIERS.md into the repo.
- [ ] BUILD_LOG.md entry.

**Files:** app scaffold, `.github/workflows/ci.yml`, BUILD_LOG.md, ARCHITECTURE.md, MODEL_TIERS.md
**Done when:** live URL opens, CI is green.
**Commit:** `chore: scaffold Next.js app with CI and Vercel deploy`

---

## Phase 2 — Prices and model tiers (Thu 17 Dec, morning)

**Goal:** every number the engine uses is sourced.

- [x] Collect prices for 6+ providers (OpenAI, Anthropic, Gemini, Mistral, DeepSeek, one hosted open-weight): flagship, mid-tier, smallest; input/output, cache and batch prices where published.
- [x] Check per provider whether batch and caching discounts stack.
- [x] Write PRICING_SOURCES.md: every price, official URL, date checked.
- [x] Finish MODEL_TIERS.md: quality tiers per task type with a source each; verify RouteLLM and SWE-Dev numbers from its "To verify" list.

**Files:** price data in the app, PRICING_SOURCES.md, MODEL_TIERS.md
**Done when:** no price or tier without a source.
**Commit:** `docs: add pricing sources and model tiers`

---

## Phase 3 — Cost engine (Thu 17 Dec)

**Goal:** a tested, deterministic engine.

- [x] Per-line lever order: routing OR downgrade (never both) → batch → caching → 20% committed.
- [x] "Must stay frontier" lines get no routing or downgrade.
- [x] Routing split defaults from MODEL_TIERS.md (classification 70%, summarisation 50%, chat 60%, RAG 30%, code 20%, agentic 10%).
- [x] Never show a more expensive model as savings.
- [x] Cost-engine tests (at least 5), including one proving levers aren't double-counted.
- [x] BUILD_LOG.md entry.

**Files:** cost engine + tests, BUILD_LOG.md
**Done when:** engine tests pass in CI.
**Commit:** `feat: add deterministic cost engine with lever ordering and tests`

---

## Phase 4 — Input form and results (Fri 18 Dec)

**Goal:** a visitor can enter workloads manually and see a full results page.

- [x] Workload form: multiple lines, all fields (provider/model, requests/month, input/output tokens, task type, quality requirement, repeated-prefix %, deferrable %); persists across reloads; input validation.
- [x] Routing split slider, labelled as an assumption.
- [x] Calculate server route: runs the engine, saves the report in Neon (no personal data).
- [x] Results page: headline numbers, per-line breakdown with one-sentence reason, top-3 models per line, lever chart, lever order shown.
- [x] Bands: >$1,000/month shows Meterline prominently; <$50/month or efficient says so honestly + price-drop signup.
- [x] DECIDE: message for savings between $50 and $1,000/month.
- [x] DECIDE: visual style.
- [x] Draft LANDING_COPY.md (hero, subheadline, CTA, mocked social proof, 5-question FAQ).
- [ ] Hold customer conversation 1 if available.
- [x] BUILD_LOG.md entry.

**Files:** form, calculate route, results page, LANDING_COPY.md, BUILD_LOG.md
**Done when:** manual input → results works on the live URL.
**Commit:** `feat: add workload form, calculate route and results page`

---

## Phase 5 — AI intake and abuse protection (Sat 19 Dec)

**Goal:** plain-English intake works, fails safely, and is capped.

- [x] DECIDE: exact limits: requests per IP per hour, max input characters, daily LLM cap, LLM timeout. Fill the TODOs in ARCHITECTURE.md.
- [x] Intake server route: max input length → rate limit + daily cap (counters in Neon) → Gemini JSON call with timeout → schema validation.
- [x] Review screen: AI-filled fields editable, inferred values marked.
- [x] Fallback to the manual form with a clear message on failure, timeout, invalid output, rate limit or cap.
- [x] LLM output validation tests (at least 2).
- [x] Write PROMPTS.md: full prompt, output schema, why, what didn't work.
- [ ] Hold customer conversation 2.
- [ ] Draft GTM.md.
- [ ] BUILD_LOG.md entry.

**Files:** intake route, review UI, validation tests, PROMPTS.md, GTM.md, ARCHITECTURE.md, BUILD_LOG.md
**Done when:** intake works with AI on, and the app still works with AI off.
**Commit:** `feat: add plain-English intake with schema validation and fallback`

---

## Phase 6 — Leads, sharing and quality (Sun 20 Dec)

**Goal:** all six MVP features work end to end on the live URL.

- [ ] Lead capture: email + optional company, role, spend band; attaches to report in Neon; rate limited per IP.
- [ ] Resend email with the report link.
- [ ] Public `/r/[id]`: email and company stripped; dynamic OG image with savings figure; Twitter/X card tags; CTA back to Home.
- [ ] 404 page for unknown report IDs.
- [ ] Lighthouse mobile on the live URL: Performance ≥85, Accessibility ≥90, Best Practices ≥90; fix what fails.
- [ ] Hold customer conversation 3; write CUSTOMER_CONVERSATIONS.md (3 × 150–300 words).
- [ ] Draft UNIT_ECONOMICS.md and METRICS.md.
- [ ] BUILD_LOG.md entry.

**Files:** lead route, share page, OG image, 404, CUSTOMER_CONVERSATIONS.md, UNIT_ECONOMICS.md, METRICS.md, BUILD_LOG.md
**Done when:** all 6 MVP items in the Definition of done are ticked.
**Commit:** `feat: add lead capture, email and shareable report with OG image`

---

## Phase 7 — Docs, final checks and submit (Mon 21 Dec)

**Goal:** everything submitted well before 11:59 PM IST.

- [ ] Finish GTM.md, UNIT_ECONOMICS.md, METRICS.md, LANDING_COPY.md to word limits.
- [ ] Write TESTS.md: every test, file, what it covers, how to run.
- [ ] Write RETRO.md: 5 questions, 150–400 words each (incl. AI-tool disclosure).
- [ ] Write README.md: summary, 3+ screenshots, demo video link, quick start, Decisions section with 5 trade-offs, deployed link.
- [ ] Record demo video.
- [ ] Fill the "TODO: my own reasoning" in ARCHITECTURE.md.
- [ ] Final BUILD_LOG.md entry.
- [ ] Check: CI green on latest commit; live URL opens in a fresh browser; commits on 5+ distinct days (`git log --pretty=format:"%ad" --date=short | sort -u | wc -l`).
- [ ] Make the GitHub repo public (rokar0028/cutcost is private until now).
- [ ] Submit the Google Form.
- [ ] Bonus only if all of the above is done.

**Files:** README.md, RETRO.md, TESTS.md, all entrepreneurial files, BUILD_LOG.md
**Done when:** form submitted.
**Commit:** `docs: add README, retro, tests list and final build log`

---

## Definition of done

- [ ] Public GitHub repo URL
- [ ] Live deployed URL reachable
- [ ] MVP 1: workload input, 6+ providers × 3 tiers, multi-line, persists on reload
- [ ] MVP 2: plain-English intake, schema-validated, review with inferred fields, fallback
- [ ] MVP 3: cost engine, all levers, no double-counting, order shown
- [ ] MVP 4: results page with headline numbers, breakdown, top-3, chart, bands
- [ ] MVP 5: lead capture in Neon, Resend email, rate limit, max input, daily cap
- [ ] MVP 6: `/r/[id]` stripped of email/company, OG image, Twitter/X tags
- [ ] README.md (summary, 3+ screenshots, demo video link, quick start, 5 Decisions, deployed link)
- [ ] ARCHITECTURE.md
- [ ] BUILD_LOG.md (one dated entry per day, all 6 days)
- [ ] RETRO.md (5 × 150–400 words)
- [ ] TESTS.md (8+ tests: 5+ engine incl. no-double-count, 2+ LLM validation)
- [ ] `.github/workflows/ci.yml` green on latest commit
- [ ] PRICING_SOURCES.md
- [ ] MODEL_TIERS.md
- [ ] PROMPTS.md
- [ ] GTM.md (300–700 words)
- [ ] UNIT_ECONOMICS.md (300–700 words)
- [ ] CUSTOMER_CONVERSATIONS.md (3 real × 150–300 words)
- [ ] LANDING_COPY.md
- [ ] METRICS.md (200–500 words)
- [ ] Lighthouse mobile: Perf ≥85, A11y ≥90, Best Practices ≥90
- [ ] Commits on 5+ distinct days
- [ ] Google Form submitted

## Cut list (drop in this order if behind)

1. All bonus features and future scope.
2. Visual polish beyond what Lighthouse and readability need.
3. Extra tests beyond the required 8.
4. Extra providers or models beyond 6 providers × 3 tiers.

Never cut: any of the 6 MVP features, any required file, CI, the live deployment, or the 3 real customer conversations.

---

## Future scope (only after Definition of done is complete)

**Bonus features listed in the brief** (only after the MVP works end to end):
- Live spot-check: user pastes one real prompt and sees the current model's answer next to the recommended model's. Cap usage tightly.
- Usage import: upload a usage CSV exported from the OpenAI or Anthropic console to fill the form.
- Price-change alerts: re-run saved reports when a provider changes prices; email users whose savings changed.
- Embeddable widget: a `<script>` tag a blogger could drop into a post.
- Launch post: a short blog post or X thread announcing the tool.

**Own ideas, not in the brief:**
- Margin per creator: what each end user costs the creator tool versus what they pay.
- Viral spike simulator: what the bill looks like if usage grows 10×.
- Image and video API costs (outside the brief's LLM token scope).
- One-click handoff of the recommended setup to Meterline's gateway.
