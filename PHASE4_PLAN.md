# PHASE 4 PLAN — Input form and results (Fri 18 Dec 2026)

**Status 18 Dec:** built. Form, `/api/calculate`, `/r/[id]`, bands, LANDING_COPY.md; 26 tests pass, build green, checked end to end on localhost with Neon. All DECIDE items settled 18 Dec (recommended options).

Source: PLAN.md Phase 4, the brief PDF ("1. Workload input", "4. Results page", "5. Lead capture", LANDING_COPY.md, TESTS.md), ARCHITECTURE.md sections 2–3, `lib/engine.ts`, `lib/engine-types.ts`, `lib/pricing.ts`, `lib/tiers.ts`, Next 16 docs (`guides/forms.md`, `getting-started/route-handlers.md`, `file-conventions/dynamic-routes.md`). **DECIDE** = yours to pick. *(suggestion)* = mine, not from the brief.
All commands are PowerShell, run from `C:\Users\Admin\Desktop\credex-assignment`.

**Goal:** a visitor enters workloads by hand and sees a full results page.
**Done when:** manual input → results works on https://credex-assignment-black.vercel.app, and CI is green.
**Commit:** `feat: add workload form, calculate route and results page`

## What the brief requires (checked in the PDF)

- Per line: provider and model, requests/month, average input and output tokens, task type (6), quality requirement (3), repeated-prefix share, share that can wait 24 h. "A workload can have several lines."
- "Form state must persist across page reloads." No login. "Email is asked for only after the user has seen their results."
- Results: current monthly, optimised monthly, annual savings ("big and clear"); per line "current model and cost → recommended change → savings, with a one-sentence reason"; top three model options per line (price, quality tier, trade-off); a chart of each lever (downgrade, caching, batch, routing).
- Over $1,000/month savings: "surface Meterline prominently". Under $50/month or already efficient: "say so honestly. Don't invent savings." Offer a "tell me when prices drop for my stack" signup.
- "Visual quality matters. This is the page people screenshot and share."
- Routing: "state your assumed split and why". Committed discount: 20% "and say so".
- LANDING_COPY.md: hero ≤10 words, subheadline ≤25 words, primary CTA, social proof ("mocked is fine; label it as mocked"), FAQ with 5 real questions including "Is my data stored?" and "How accurate is this?"
- Stack is free: Next.js, TypeScript, Tailwind allowed; Neon allowed.

## Already decided (not reopened)

- Engine is done: `calculateReport(lines)` returns a `Report` with `lines[].reason`, `lines[].options` (top 3), `byLever`. It throws on invalid input.
- Report saved at Calculate time with no personal data (ARCHITECTURE.md step 5).
- Public report URL is **`/r/[id]`** (ARCHITECTURE.md, PLAN Phase 6). The Phase 4 prompt said `/report/[id]`; I kept `/r/[id]` so the docs stay true.
- Phase 6 owns: lead capture, Resend email, OG image, Twitter tags, the 404 polish, rate limiting on the lead form.

---

## Step 1 — Database (Neon)

- [ ] `npm install @neondatabase/serverless` *(suggestion: driver)*. Why: its `neon()` HTTP client sends one query per request, with no connection pool to manage on serverless functions. Matches ARCHITECTURE.md section 5 item 3.
- [ ] `db/schema.sql`, run once on the `cutcost` project (Neon SQL editor or the Neon connector):

```sql
create table if not exists reports (
  id          text primary key,            -- 12-char random, base64url
  created_at  timestamptz not null default now(),
  input       jsonb not null,              -- WorkloadLine[]: models, volumes, shares only
  result      jsonb not null,              -- Report as calculated, so old links keep their numbers
  prices_checked_at date not null          -- from lib/pricing.ts checkedAt
);
```

- [ ] `lib/db.ts`: `saveReport(input, result): Promise<string>` and `getReport(id): Promise<{input, result} | null>`. Id = `crypto.randomBytes(9).toString('base64url')` *(suggestion: no extra dependency; not guessable)*.
- No personal data: the table has no email, IP or company column. Leads get their own table in Phase 6.
- **Files:** `package.json`, `db/schema.sql`, `lib/db.ts`
- **Done when:** the table exists in Neon and `saveReport` then `getReport` round-trips.
- **Verify:** run the SQL, then `select count(*) from reports;` in the Neon SQL editor.

## Step 2 — Input schema (`lib/schema.ts`)

- [ ] `npm install zod` *(suggestion)*. It is already in `node_modules` (pulled in by eslint-config-next 4.6.7) but not a direct dependency. Phase 5 needs a schema for the LLM output anyway ("validate it against a schema in code"), so one schema serves the form, the calculate route and intake.
- [ ] `WorkloadSchema`: 1–20 lines *(suggestion: cap of 20, to bound DB rows and work)*. Each line:
  - model is one of the `MODELS` keys
  - requests, input tokens and output tokens: finite, ≥ 0, with a sane max *(suggestion: 1e9 requests, 1e6 tokens)*
  - task type and quality are the enum values
  - the three shares are 0–1
- [ ] Same rules as `validate()` in `lib/engine.ts`; the engine still throws as a last guard. The UI shows percentages 0–100 and divides by 100 before validating.
- **Files:** `lib/schema.ts`, `tests/schema.test.ts`, `package.json`
- **Done when:** tests pass for a valid line, an unknown model, a share above 1, negative tokens, 0 lines and 21 lines.
- **Verify:** `npm test`

## Step 3 — Calculate route (`app/api/calculate/route.ts`)

- [ ] `POST` with a JSON body `{ lines }`. The handler:
  - parses with `WorkloadSchema`; on failure returns 400 with field errors
  - runs `calculateReport`
  - calls `saveReport`
  - returns `{ id }`
- [ ] Rejects bodies over ~50 KB with 413 *(suggestion)*. Returns a 500 with a plain message if Neon fails; the form keeps its state.
- **Why a Route Handler and not a Server Action** *(suggestion)*: the form holds a dynamic list of lines in client state, so it sends JSON rather than flat `FormData`. A plain `POST(request)` is easy to unit test, and Phase 5's intake route will look the same.
- **Files:** `app/api/calculate/route.ts`, `tests/calculate-route.test.ts`
- **Tests** (mock `lib/db` with `vi.mock`):
  - valid input → 200, an `id`, and `saveReport` called with input and result
  - invalid input → 400, `saveReport` not called
  - the stored result equals `calculateReport(input)`, using the caption-bot line from the engine tests
- **Verify:** `npm test`. Then, locally, run:

  ```powershell
  Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/calculate -ContentType 'application/json' -Body '{"lines":[...]}'
  ```

  Then run the same on the Vercel URL.

## Step 4 — Workload form (home page)

- [ ] `app/workload-form.tsx` (`'use client'`), rendered by `app/page.tsx` below the hero.
- [ ] One card per line:
  - model `<select>` grouped by provider (`<optgroup>` from `MODELS`)
  - requests, input tokens, output tokens (number inputs)
  - task type and quality (selects)
  - prefix % and deferrable % (number inputs or sliders 0–100)
- [ ] Add and remove line buttons. Start with one example line *(suggestion: the caption bot from the pitch)*.
- [ ] **Routing slider** per line:
  - 0–100%, defaulting to `ROUTING_DEFAULTS[taskType]`, and it resets when the task type changes
  - labelled *"Assumption: share of easy requests a small model can handle"*, with a link to MODEL_TIERS.md
  - hidden for "must stay frontier", because the engine routes none of those requests
- [ ] **Persistence:** save to `localStorage` key `cutcost.workload.v1` on change. Load it in `useEffect` after mount to avoid a hydration mismatch. If the saved JSON fails the schema, drop it.
- [ ] **Validation:** run `WorkloadSchema` before submit and show errors next to each field. Every input has a `<label>`, and errors use `aria-describedby`.
- [ ] **Submit:** POST to `/api/calculate`, show a pending state (Neon cold start can take a few seconds), then `router.push('/r/' + id)`. On error, show the message and keep the form as it is.
- **Files:** `app/page.tsx`, `app/workload-form.tsx`
- **Done when:** two lines can be entered, a reload keeps them, bad values show errors, and submit lands on `/r/[id]`.
- **Verify:** check locally with `npm run dev`, including a reload test. Then repeat on the Vercel URL on a phone-sized viewport.

## Step 5 — Results page (`app/r/[id]/page.tsx`)

- [ ] A Server Component. `const { id } = await params` (params is a Promise in Next 16). It calls `getReport(id)`, and `notFound()` when there is no report. Phase 6 styles the 404.
- [ ] `app/r/[id]/report-view.tsx` is a pure component taking `Report`, so it can be tested without the DB. It shows:
  1. **Headline:** current monthly, optimised monthly and annual savings, in large type.
  2. **Band message** (see Step 6).
  3. **Per-line table:**
     - current model and cost → change (downgrade to X / route N% to Y / keep model) → savings
     - the `reason` sentence
  4. **Top 3 options per line:** model, quality tier, $/month and trade-off.
  5. **Lever chart:** one horizontal bar per lever in engine order (routing or downgrade → batch → caching → committed), each with its $ value written out. The committed bar is labelled "Meterline 20% (assumption)".
  6. **Assumptions note:**
     - you use no caching or batch today
     - the routing split per task
     - the 20% committed discount
     - prices checked on `prices_checked_at`, with a link to PRICING_SOURCES.md
- [ ] Chart: CSS bars, with no chart library *(suggestion)*. Four or five bars need no dependency, and the text values keep it accessible.
- **Files:** `app/r/[id]/page.tsx`, `app/r/[id]/report-view.tsx`, `tests/report-view.test.tsx`
- **Test:** `renderToString(<ReportView report={fixture} />)` from `react-dom/server` (already installed). It must contain the three headline figures and every line's reason.
- **Done when:** a saved id renders every section, and an unknown id gives a 404.
- **Verify:** open locally, then on Vercel. Check that the 1440 px and 390 px widths both look screenshot-worthy.

## Step 6 — Bands

Monthly savings = `currentMonthly − optimisedMonthly`.

| Band | Shown |
|---|---|
| > $1,000/month | A Meterline block placed high on the page: "Capture more of this with committed capacity", plus a "Book a call" button. The button only scrolls to the email form in Phase 6. |
| $50 – $1,000 | Savings stated plainly, "Email me this report" (Phase 6), one quiet Meterline line |
| < $50, or already efficient | "Your setup is already lean. We won't invent savings." plus a "Tell me when prices drop for my stack" form. |

- **DECIDED 18 Dec — "already efficient":** the 20% committed discount always saves something, so no report ever shows $0 savings. Options:
  - (a) savings before the committed discount are under 5% of current spend
  - (b) only the $50 rule
  
  **Chosen (a)**: otherwise a large, already-optimal team gets told it is wasting money.
- **DECIDED 18 Dec — $50–$1,000 message.** Options:
  - (a) state the savings plainly, then "Email me this report" (Phase 6), with no Meterline pitch
  - (b) the same, plus one quiet line about Meterline
  - (c) treat it like the >$1,000 band

  **Chosen (b)**: honest and still useful to Meterline, without overselling a few hundred dollars.
- **DECIDED 18 Dec — where the price-drop email goes, and Resend now or later.** Options:
  - (a) build it fully now: leads table, Resend, rate limit
  - (b) show the form now, posting to the Phase 6 lead route with `kind: 'price_drop'`
  - (c) skip it until Phase 6

  **Chosen (b)**: one lead route, one table and one rate limiter. In Phase 4 the form renders but is disabled with "coming soon", and Phase 6 wires it to the lead route and Resend. The brief's abuse protection covers the lead form, so storing email without the rate limit would fall short.
- **Files:** `app/r/[id]/report-view.tsx`
- **Test:** add to `report-view.test.tsx` three fixtures, one per band, and assert which message shows.

## Step 7 — Visual style

- **DECIDED 18 Dec.** Options:
  - (a) reuse the pitch deck look:
    - background #F6F4EE, ink #12161F, accent #3DDC97
    - green text #0F7A50 for savings, orange #B4410C for today's cost
    - Space Grotesk for headings, Inter for body text, via `next/font/google`
  - (b) a plain neutral Tailwind look

  **Chosen (a)**: the pitch and the product match, it is already designed, and the colours carry meaning (orange = today, green = saved).
- Check contrast: the accent #3DDC97 only goes on dark backgrounds, never as text on the light background (it fails AA there). Use #0F7A50 for green text on light.
- **Files:** `app/globals.css`, `app/layout.tsx`

## Step 8 — LANDING_COPY.md (draft, root of the repo)

- [ ] Hero (≤10 words). Draft: "Cut your LLM bill. Keep your quality." (7 words, the pitch's line)
- [ ] Subheadline (≤25 words). Draft: "Describe your workload and see which cheaper models, caching and batch pricing you're missing, with every price traced to the provider's own page." (24 words)
- [ ] Primary CTA. Draft: "Check my savings"
- [ ] Social proof block, **labelled "Mocked — placeholder"**:
  - use only generic counters such as "[N] reports run" or "[N] providers compared"
  - no names, no quotes, no logos
  - once the customer conversations happen, replace it with real, permitted quotes
- [ ] FAQ with 5 questions, including the two required ones:
  1. Is my data stored? (yes: workload numbers only, no email unless you give it, see Phase 6)
  2. How accurate is this?
  3. Where do the prices come from?
  4. Why should I trust a "good enough" model?
  5. What is Meterline and why is this free?
- [ ] Use the hero, subheadline and CTA on the home page.
- **Files:** `LANDING_COPY.md`, `app/page.tsx`

## Step 9 — Ship and log

- [x] Run `npm run lint`, `npm run typecheck` and `npm test`. All must be green.
- [x] Commit `feat: add workload form, calculate route and results page`, push, and wait for the Vercel deploy. `DATABASE_URL` is already set in Vercel.
- [x] End-to-end on the live URL (18 Dec: form loads, calculate returns an id, /r/[id] shows $1,400 → $698, bad input 400, unknown id 404):
  - enter 2 lines
  - reload, and check that both are kept
  - calculate
  - check that `/r/[id]` shows everything
  - open that link in a private window: it must work with no login
  - check `/r/nope`: it must give a 404
- [x] BUILD_LOG.md Day 3 (18 Dec): Hours worked, Shipped today, Learned, Stuck on, Tomorrow (Phase 5).
- [x] Tick PLAN.md Phase 4.

## End-of-phase checklist

- [x] Form: multiple lines, all fields, persists across reloads, validated on client and server
- [x] Routing slider labelled as an assumption
- [x] `/api/calculate` validates, calculates and saves; no personal data in `reports`
- [x] `/r/[id]`:
  - headline numbers
  - per-line reasons
  - top 3 options
  - lever chart in order
  - assumptions shown
- [x] Three bands render correctly
- [x] The four DECIDED items (already-efficient rule, $50–$1,000 message, price-drop signup, visual style) are recorded in RFC.md's decision log
- [x] LANDING_COPY.md drafted, with the mocked block labelled
- [x] New tests pass: schema 6, route 4, report view 4 (26 total with the existing 12)
- [x] Live URL works end to end; CI green; BUILD_LOG entry written

## Risks and open questions

- **The calculate route has no rate limit.** The brief only requires one on the lead form and the LLM endpoint, but anyone could fill the `reports` table. Mitigations here: the 20-line cap and the body-size cap. Add a per-IP limit in Phase 5 when the limiter exists. Accepted 18 Dec with the defaults.
- **Neon cold start:** the first calculate after idle is slow. Covered by the pending state; not measured yet.
- **Stored results go stale:** a report saved today keeps today's prices. That is intended (links stay stable) and is shown via `prices_checked_at`.
- **Engine text in the UI:** the reason and trade-off templates have never been seen in a real UI. Expect wording fixes.
- **Unverified prices:** Gemini and Mistral batch/cache stacking is still "unverified", and Gemini 3.8 Flash doubles in price on 1 Jan 2027. Neither blocks Phase 4, but the results page should not claim more certainty than PRICING_SOURCES.md has.
- **Time:** this is the largest phase and is planned for one day. If it slips, cut the visual polish first and keep the data path.
- **Open:** the plain-English box shares the home page with this form. Phase 5 adds it above the form; keep room for it in the layout.
