# PHASE 6 PLAN — Leads, sharing and quality (Sun 20 Dec 2026)

**Status 19 Dec:** plan only, nothing built. DECIDE items are open.

Source: PLAN.md Phase 6 + Definition of done; the brief PDF ("How it works" 4–5, "5. Lead capture, storage, and abuse protection", "6. Shareable result URL", "Constraints", CUSTOMER_CONVERSATIONS.md, UNIT_ECONOMICS.md, METRICS.md, "Git history requirements"); ARCHITECTURE.md sections 2–5; RFC.md; LANDING_COPY.md FAQ; PHASE5_PLAN.md; `db/schema.sql`, `lib/db.ts`, `lib/limits.ts`, `lib/schema.ts`, `app/r/[id]/page.tsx`, `app/r/[id]/report-view.tsx`, `app/layout.tsx`, `app/api/calculate/route.ts`, `.env.example`, `package.json`. Next 16 docs: `file-conventions/metadata/opengraph-image.md`, `functions/image-response.md`, `functions/generate-metadata.md`, `file-conventions/not-found.md`, `file-conventions/loading.md` (status codes), `getting-started/metadata-and-og-images.md`. Web pages checked 19 Dec: resend.com/pricing, Resend send-email API reference, Resend test-address page.

**DECIDE** = yours to pick. *(suggestion)* = mine, not from the brief. **VERIFY** = not confirmed from docs; the step that settles it is named.
All commands are PowerShell, run from `C:\Users\Admin\Desktop\credex-assignment`.

**Goal:** all six MVP features work end to end on the live URL.
**Done when:** the 6 MVP items in PLAN.md's Definition of done are ticked, checked on https://credex-assignment-black.vercel.app, CI green.

## What the brief requires (checked in the PDF)

- "They can save the report by entering their email, and high-savings users are offered a call with Meterline."
- "No login is required. Email is asked for only after the user has seen their results."
- "Email capture, with optional company name, role, and monthly LLM spend band."
- "Stored in a real backend: … Neon …"
- "A transactional email (Resend, Postmark, or SES free tier) with a link to the report."
- "Abuse protection on the lead form and on the LLM endpoint: rate limiting per IP, a maximum input length, and a hard daily spend cap on your LLM key. Document your choices and what happens when the cap is hit."
- "Each report gets a unique public URL." (done in Phase 4)
- "Email and company name are stripped from the public version; models, volumes, and savings are shown."
- "A dynamically generated Open Graph image that shows the savings figure (and Twitter/X card tags)." "This is the growth loop. Design it like one."
- For savings under $50/month: "Offer a 'tell me when prices drop for my stack' signup instead."
- "Lighthouse mobile scores on the deployed URL: Performance ≥ 85, Accessibility ≥ 90, Best Practices ≥ 90."
- "No secrets in the repo or the client bundle."
- CUSTOMER_CONVERSATIONS.md: "3 conversations, 150-300 words each", "10-15 minutes each, with people who pay for LLM APIs". For each: "name or initials, role, company stage, approximate monthly LLM spend, 3+ direct quotes, the most surprising thing they said, and what it changed in your product." "These conversations must be real. Invented interviews are easy to spot and are an instant rejection."
- UNIT_ECONOMICS.md (300–700 words): value of a converted customer (state margin and contract size), CAC per GTM channel, conversion rates needed report → call booked → paying customer, what must be true for $1M ARR in 18 months. "Show the math."
- METRICS.md (200–500 words): North Star and why, 3 input metrics, what to instrument first, what number would change direction. "Daily active users is the wrong answer."
- 404 page: **not in the brief** (it's in PLAN.md and RFC.md).
- Git: "Commits on at least 5 distinct calendar days within the 6-day window."

## What I checked outside the brief (19 Dec)

- **Git days so far: 3** (16, 17, 18 Dec; `git log --pretty=format:"%ad" --date=short | sort -u`). Committing today (19), 20 and 21 makes 6. **A day with no commit now costs the 5-day rule.** Commit this plan today.
- **Resend free plan** (resend.com/pricing): "limited to 100 emails per day", 3,000 a month, 3 custom domains. This answers the ARCHITECTURE.md section 5 TODO.
- **Resend API** (send-email reference): `POST https://api.resend.com/emails`, header `Authorization: Bearer <key>`, required `from`, `to`, `subject`; `html`/`text` optional. Header `Idempotency-Key` (unique per request, expires after 24 h, ≤256 chars). Plain `fetch` is enough, so **no Resend SDK dependency**.
- **VERIFY (Step 1):** whether the shared sender `onboarding@resend.dev` can mail anyone or only the account owner. The pages I read don't say. If owner-only, a reviewer entering their email gets nothing unless a domain is verified. See Step 0 DECIDE 2.
- `RESEND_API_KEY` is already in `.env.local` (36 chars, value not printed) and in `.env.example`.
- **OG image:** `app/r/[id]/opengraph-image.tsx` default-exports a function that gets `params` and returns `ImageResponse` from `next/og` (built in, no dependency). Exports `alt`, `size`, `contentType`. Limits: flexbox only (no grid), 500 KB bundle, fonts must be `ttf`/`otf`/`woff` (the `next/font` setup in `layout.tsx` can't be reused). "Cached by default unless it uses a Request-time API." Reports never change, so caching per ID is right, and it also answers ARCHITECTURE scaling item 5.
- **Twitter/X tags:** `generateMetadata` with `twitter: { card: 'summary_large_image' }`. An `opengraph-image` file gives `og:image`; `twitter-image` is a separate file convention. **VERIFY (Step 4):** whether `twitter:image` is filled from `opengraph-image` alone; if not, re-export the same function as `twitter-image.tsx` (one line).
- **metadataBase** must be set for relative image URLs: "Without it, social images use a fallback origin and can produce a warning." Not set in `app/layout.tsx` today.
- **Streamed metadata:** for dynamic pages, `generateMetadata` output "can be streamed" after the UI. **VERIFY (Step 4)** with a crawler user agent that `og:image` is in `<head>` of the HTML a link-preview bot gets.
- **404 status:** with Cache Components "Sending the shell starts the response with a `200`", and a streamed 404 gets `<meta name="robots" content="noindex">` instead of a 404 status. `/r/[id]` calls `notFound()` inside `<Suspense>`, so an unknown ID today almost certainly returns **200 + noindex**. See Step 5.
- The report page already says email capture is "Coming soon" (`ComingSoonForm` in `report-view.tsx`, a `shortcut:` comment points to Phase 6). The `reports` table holds no personal data, so "stripping" is structural: leads go in their own table and the public page never reads it.

## Already decided (not reopened)

- Neon for leads (RFC), Resend for email (RFC), Vercel Hobby.
- Report saved at Calculate with no personal data; the lead attaches later (RFC, ARCHITECTURE step 7).
- Lead route reuses `hit()` / `ipKey()` from `lib/limits.ts` (PHASE5_PLAN). Counters store an HMAC, never a raw IP.
- Route Handlers, not Server Actions; zod validation at the server; no login; Vitest unit tests only, no E2E.
- If the email fails, the lead is still saved and the link is shown on screen (ARCHITECTURE section 5, item 4).
- No PII in logs: log reason codes only, never the email.
- Bonus features (price-change alerts etc.) stay out until the MVP is done. The "tell me when prices drop" signup only **stores** the request.

---

## Step 0 — Decisions (before code)

| # | DECIDE | Options | Recommended |
|---|---|---|---|
| 1 | Spend bands | (a) `<$1k`, `$1k–10k`, `$10k–50k`, `>$50k`, "Not sure" · (b) 3 bands · (c) free number | **(a)**: lines up with the $1,000/mo Meterline threshold the report already uses; "Not sure" avoids guesses. |
| 2 | Resend sender | (a) `onboarding@resend.dev`, accept it may only reach your own inbox · (b) verify a domain you own (DNS records, ~30 min + propagation) · (c) switch to Postmark/SES | **(b) if you have a domain, else (a)** and state the limit in README; the on-screen link still works for everyone. Settle after the Step 1 VERIFY. |
| 3 | Lead limit per IP | 3 / **5** / 10 per hour | **5**: a person saves 1–2 reports; a spammer is stopped fast. |
| 4 | Daily email cap (global) | none / **90 per day** / 50 | **90**: stays under Resend's 100/day so the account isn't blocked; after the cap the lead is saved and the link shown, no email. *(suggestion)* Prevents the form being used to mail strangers in bulk. |
| 5 | Limiter failure on lead route | fail open / **fail closed** | **Fail closed** (503, "try again"): the route stores personal data and sends mail, same reasoning as intake. |
| 6 | "Offered a call" for high band | (a) checkbox "I'd like a call" saved on the lead + line in the email · (b) link to a booking page · (c) email copy only | **(a)**: Meterline is fictional, so there's no real calendar; the flag is what sales would act on. |
| 7 | Price-drop signup (low band) | (a) same lead route with `kind: 'price_alert'` · (b) separate table | **(a)**: one route, one limit, one table. |
| 8 | Role field | (a) free text ≤60 chars · (b) select: Founder / Engineer / Eng lead / Other | **(b)**: no free text to sanitise, cleaner data for METRICS. |
| 9 | Consent line under the form | (a) "We'll email you this link. Meterline may contact you about these savings." + "Delete my data" contact · (b) checkbox consent | **(a)**: email is the only use; a separate checkbox only for the call (DECIDE 6). |
| 10 | Lead retention | 90 days / **12 months** / until deleted on request | **12 months, delete on request**; state it in the FAQ. *(suggestion)* No cron: note it as a known gap. |
| 11 | OG font | (a) `ImageResponse` default font · (b) bundle Space Grotesk TTF (OFL) | **(b)** if the file stays well under 500 KB: the image "people screenshot and share" should match the page. Else (a). |
| 12 | `metadataBase` | (a) hardcode the live URL · (b) from `VERCEL_PROJECT_PRODUCTION_URL` with localhost fallback | **(b)**: previews and local get correct URLs. |
| 13 | Unknown report ID | (a) keep streamed 404 (status 200 + noindex) · (b) move `getReport` out of `<Suspense>` so `notFound()` runs before streaming → real 404 | **(b)** if Step 5 shows it's small; else (a) and document. |
| 14 | Commits | one `feat:` commit (PLAN.md) · **three**: lead+email, share+OG+404, docs | **Three**, matching Phase 5; spreads work across the day. |

## Step 1 — Leftovers and smoke tests (≈40 min)

Blocks the live checks later. Needs you for the dashboard and the push.
1. Vercel → Project → Settings → Environment Variables: add `GEMINI_API_KEY`, `IP_HASH_SECRET` (new random value, not the local one *(suggestion)*), `RESEND_API_KEY`, and `RESEND_FROM` if DECIDE 2 = (b). Production + Preview.
2. Push `main` (I'll ask before pushing). Wait for the deploy.
3. Live check of Phase 5 VERIFYs: send `x-forwarded-for: 1.2.3.4` to `/api/calculate` twice from one machine and confirm both count against the **real** IP (read the `rate_counters` key in Neon: it must not match the HMAC of 1.2.3.4). Log whether `x-vercel-ip-country` is present (one temporary log of the header's presence, not its value; remove after).
4. Resend smoke test (local script, scratchpad, not committed): send one email from the chosen sender to (a) your own address, (b) a second address you own. **Settles DECIDE 2.**

**Done when:** env vars set, live deploy green, both VERIFYs written into PHASE5_PLAN.md status, Resend result known.

## Step 2 — Leads table and schema (≈30 min)

- `db/schema.sql`: append
  ```sql
  create table if not exists leads (
    id          text primary key,                       -- random, also the email Idempotency-Key
    report_id   text not null references reports(id),
    created_at  timestamptz not null default now(),
    kind        text not null,                          -- 'report' | 'price_alert'
    email       text not null,
    company     text,
    role        text,
    spend_band  text,
    wants_call  boolean not null default false,
    emailed     boolean not null default false
  );
  ```
  Run once on Neon project `cutcost` (I'll show the SQL before running).
- `lib/schema.ts`: `LeadSchema` (zod): `reportId` (12-char base64url, same regex as `getReport`), `kind` enum, `email` (`z.email()`, max 254, trimmed, lower-cased), `company` optional max 100, `role` enum (DECIDE 8), `spendBand` enum (DECIDE 1), `wantsCall` boolean default false, `website` honeypot must be empty *(suggestion)*. Add `leadPerIpPerHour`, `emailsPerDay` to `LIMITS`.
- `lib/db.ts`: `saveLead(lead): Promise<string>` and `markEmailed(id)`. Nothing that reads leads is exported for pages.

**Test:** `tests/lead-schema.test.ts`: valid lead passes; bad email, long company, unknown band, filled honeypot, malformed reportId all fail.
**Done when:** table exists, tests pass, typecheck green.

## Step 3 — Lead route + Resend (≈1.5 h)

`app/api/lead/route.ts`, `POST`, order:
1. Parse JSON → `LeadSchema` → 400 `bad_request` / `invalid`.
2. Per-IP limit `hit('lead:'+ipKey, 'hour', 5)` → 429; limiter error → 503 (DECIDE 5). Missing `IP_HASH_SECRET` → 503.
3. `getReport(reportId)` → 404 if unknown (no leads for made-up IDs).
4. `saveLead` → id.
5. If `RESEND_API_KEY` set and daily cap `hit('email:day', 'day', 90)` passes: `fetch('https://api.resend.com/emails')` with `Idempotency-Key: lead-<id>`, `AbortSignal.timeout(10_000)`, fixed subject and body (report link + call line if `wantsCall`). **No user text in the email** (company is never echoed), so the form can't be used to send arbitrary content. On 2xx → `markEmailed`.
6. Return `{ ok: true, emailed, url }`. Email failure or cap → still 200, `emailed: false`.
- Logs: reason code + status only.
- `lib/email.ts` *(suggestion)* holds the one `sendReportEmail()` so the route test can mock it, like `lib/limits` in the calculate test.

**Tests** (`tests/lead-route.test.ts`, mocking `lib/db`, `lib/limits`, `lib/email`): 200 + emailed; 400 bad body; 400 invalid email; 404 unknown report; 429 limited; 503 limiter error; Resend failure → 200 `emailed: false` and lead saved; cap hit → no send; no email address appears in `console` output (spy).
**Done when:** tests pass; one real local run sends a real email (Step 1 address) and the row shows `emailed = true`.

## Step 4 — Lead form on the report (≈1 h)

`app/r/[id]/report-view.tsx`: replace `ComingSoonForm` with a client `LeadForm` (new `app/r/[id]/lead-form.tsx`):
- Email (required), company, role select, spend band select, honeypot hidden from users and screen readers, "I'd like a call" checkbox only in the high band, consent line (DECIDE 9).
- `kind` = `price_alert` in the low band, `report` otherwise. Low band asks for email only *(suggestion)*.
- States: idle → sending (button disabled) → done ("Sent to you@…" or "Saved. Email is off right now; here is your link: …" with a copy button) → error (message + keep inputs). `role="status"`, labels on every field, focus moves to the status.
- Report id passes from `page.tsx` to `ReportView` (new prop).
- Remove the `shortcut:` comment.

**Test:** extend `tests/report-view.test.tsx`: each band renders the right form; low band has no call checkbox.
**Browser check:** submit on localhost in each band; 390 px width; keyboard-only.
**Done when:** a lead saves from the page and the done state shows the link.

## Step 5 — Public page: metadata, OG image, 404 (≈2 h)

1. `app/layout.tsx`: `metadataBase` (DECIDE 12).
2. `lib/db.ts`: wrap `getReport` in React `cache()` so page, metadata and image share one query.
3. `app/r/[id]/page.tsx`: `generateMetadata` → title "Save $X a year on LLM costs · CutCost" (or "already lean" wording by band), description, `openGraph` (type, url), `twitter: { card: 'summary_large_image' }`. Unknown ID → generic title.
4. `app/r/[id]/opengraph-image.tsx`: 1200×630, `alt` with the figure, savings figure huge, today → optimised, "Check yours free" + domain. Uses `bandFor()` so a lean result never shows an invented saving. Unknown ID → generic CutCost card, not an error. Font per DECIDE 11 (file in `assets/`, read once at module scope).
5. **VERIFY** `twitter:image`; add `twitter-image.tsx` re-export if missing.
6. 404: `app/not-found.tsx` with the site's look and a "Check your own savings" link (`/`). Per DECIDE 13, try moving the `getReport` await above `<Suspense>` in `page.tsx`; check with `curl.exe -I` that an unknown ID returns 404. If Cache Components blocks it, keep 200 + noindex and note it.
7. CTA back to Home on the public page: the existing "← Edit workload" link reads wrong for a visitor who didn't make the report. Add a clear "Check your own LLM bill" button near the top and bottom *(suggestion)*.
8. Privacy check: grep that `app/r/` never imports lead functions; the page source and OG image show no email/company (there's nothing to strip, by design; write that in ARCHITECTURE).

**Tests:** `generateMetadata` returns the figure for a known report and a generic title for unknown; `npm run build` passes with the OG route (check it doesn't fail the Cache Components prerender).
**Live check:** open `/r/<id>/opengraph-image` on the live URL; `curl.exe -A "Twitterbot/1.0" <url>` and confirm `og:image`, `twitter:card` in `<head>`; paste a link into a chat app or X compose box to see the card.
**Done when:** a shared link shows the savings image in a real preview; unknown IDs show the 404 page.

## Step 6 — Lighthouse mobile (≈1 h, live URL)

- Run on `/` and one `/r/[id]`: Chrome DevTools → Lighthouse → Mobile, or https://pagespeed.web.dev. No `npx lighthouse` install needed.
- Record the three scores per page in BUILD_LOG.
- Likely fixes if under target *(suggestion)*: contrast of `text-body` on `bg-paper`; missing `<main>`/headings order; layout shift from fonts; large client JS from the form; `img` without size.
**Done when:** both pages ≥85 / ≥90 / ≥90 on mobile, screenshots kept for README.

## Step 7 — Docs (≈1.5 h of writing, plus the conversation)

- **Customer conversation 3:** you hold it (10–15 min, someone who pays for LLM APIs). I don't invent any content. Afterwards I turn **your** notes into CUSTOMER_CONVERSATIONS.md:
  ```
  ## Conversation N — <initials>, <role>, <company stage>
  Date, length, monthly LLM spend (approx.)
  Quotes (3+, verbatim from your notes)
  Most surprising thing
  What it changed in CutCost (link the commit)
  ```
  150–300 words each. Conversations 1 and 2 are still open from Phases 4–5: all three are needed.
- **UNIT_ECONOMICS.md draft:** outline with the brief's 4 bullets + "Show the math" table: contract size × margin = value; CAC per GTM channel (needs GTM.md, still open from Phase 5); funnel report → email → call → paid; back-solve for $1M ARR in 18 months. Assumptions marked.
- **METRICS.md draft:** *(suggestion)* North Star = qualified calls booked per week (reports with savings >$1,000/mo that leave an email with "I'd like a call"); inputs: reports completed, share of reports shared (OG image fetches), email capture rate. Instrument first: counts from `reports` and `leads` tables (no new tooling). Change direction if capture rate stays under a stated number after N reports. You pick the numbers.
- **Updates:** ARCHITECTURE.md (lead limits, email cap, Resend quota TODO answered, why stripping is structural), RFC.md decision log rows for each DECIDE, LANDING_COPY FAQ "Is my data stored?" (retention, delete on request), `.env.example` (`RESEND_FROM` if used), PLAN.md ticks, BUILD_LOG entry for 20 Dec.

## Commit plan

| Commit | Contents | When |
|---|---|---|
| `docs: add Phase 6 plan` | this file | **19 Dec** (keeps the day count) |
| `feat: add lead capture with rate limit and report email` | Steps 2–4 | 20 Dec |
| `feat: add shareable report metadata, OG image and 404 page` | Step 5 | 20 Dec |
| `docs: add conversations, unit economics and metrics drafts` | Step 6–7 docs | 20 Dec |

Before each: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Time

≈8.5 h of build + docs, plus the conversation. Phase 7 (21 Dec) still needs GTM, README, RETRO, TESTS, the demo video and submission, so if Step 5 or 6 overruns, cut the *(suggestion)* items first (honeypot, second CTA, custom font).

## Risks

- **Resend sender limit** may make the email work only for you (DECIDE 2). Mitigation: link always shown on screen.
- **Customer conversations:** 0 of 3 held. The brief calls invented ones "an instant rejection". This is the biggest risk in the project, not the code.
- **Git days:** only 3 so far; no commit on any of 19/20/21 drops below 5.
- **OG route + Cache Components** build behaviour isn't confirmed until `npm run build` runs in Step 5.
- **Spam relay:** an emailed form can mail strangers. Fixed body, per-IP limit, daily cap and honeypot keep it small; it can't be zero without verification emails (skipped: no login in the brief).

## Open

- Step 1 VERIFYs: Resend sender scope, `x-forwarded-for` spoofing, `x-vercel-ip-country`.
- Step 5 VERIFYs: `twitter:image` from `opengraph-image`, metadata in HTML for bots, real 404 status.
- Your 14 decisions in Step 0.
