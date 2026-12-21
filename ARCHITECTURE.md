# Architecture — CutCost

CutCost estimates LLM API savings for teams building AI tools for creators (caption generators, script writers, thumbnail/title tools, video-summary apps). It is a take-home assignment for Meterline, a fictional company that sells committed-use LLM capacity and runs a routing gateway.

## 1. System diagram

```mermaid
flowchart LR
    V["Visitor browser"] --> HOME["Home page<br/>plain-English box + manual form"]
    HOME -->|"plain-English text"| INTAKE["Intake server route"]
    INTAKE -->|"check + increment"| LIMITS[("Neon: rate-limit and<br/>daily-cap counters")]
    INTAKE -->|"structured JSON request"| GEMINI["Gemini API<br/>free tier"]
    GEMINI -->|"JSON"| INTAKE
    INTAKE -->|"schema-validated lines,<br/>or fallback message"| HOME
    HOME -->|"reviewed workload lines"| CALC["Calculate server route<br/>deterministic cost engine"]
    CALC -->|"save report, no personal data"| DB[("Neon Postgres<br/>reports, leads")]
    CALC --> RESULTS["Results page"]
    RESULTS -->|"email, optional company,<br/>role, spend band"| LEAD["Lead server route"]
    LEAD --> LIMITS
    LEAD -->|"attach lead to report"| DB
    LEAD -->|"report link"| RESEND["Resend email"]
    SHARED["Public report /r/[id]<br/>email and company stripped"] -->|"read report"| DB
    SHARED --> OG["Dynamic Open Graph image<br/>savings figure"]
    SHARED -->|"CTA"| HOME
```

All server routes run on Vercel (Hobby). The Gemini key and database credentials live only in server environment variables, never in the repo or client bundle.

## 2. Data flow: plain-English input → final report

1. **Input.** The visitor either types a description into the plain-English box or fills in the manual form. Form state persists across reloads.
2. **Intake (optional AI step).** The text goes to the intake server route, which:
   - rejects input over 2,000 characters;
   - checks the per-IP rate limit (10 per hour) and the daily LLM cap (200 calls) in Neon; IPs are stored only as an HMAC hash;
   - calls Gemini for structured/JSON output;
   - validates the response against a schema in code.
   On failure, timeout, invalid output, rate limit or daily cap, the route returns a clear message and the visitor continues with the manual form. The app works fully with AI off.
3. **Review.** AI-filled fields appear in the form for review and editing, with inferred values marked. Each workload line holds: provider and model, requests/month, average input and output tokens, task type, quality requirement, % of input that is a repeated prefix, and % of requests that can wait up to 24h.
4. **Calculate.** The reviewed lines go to the calculate server route. The deterministic cost engine (no LLM) applies levers to each line in this order:
   1. **Routing or full downgrade**, whichever costs less after batch and caching, within the quality requirement. Never both, because both decide which model handles the same requests. "Must stay frontier" lines get neither. When a full switch wins, the report also shows what keeping the current model and routing only the easy requests would cost.
   2. **Batch pricing** on the deferrable share, priced on the model from step 1.
   3. **Prompt caching** on the repeated prefix, priced on the model from step 1. Whether batch and caching stack depends on each provider's published pricing.
   4. **Meterline committed discount**, applied last. Assumption: a flat 20% off list price, as the brief specifies.

   Routing uses a default share of requests sent to a small model per task type, adjustable with a slider: classification 70%, summarisation 50%, chat 60%, RAG 30%, code 20%, agentic 10%. Sources are in MODEL_TIERS.md. Every price traces to PRICING_SOURCES.md.
5. **Save.** The report is saved in Neon at Calculate time with no personal data, so it can be shared without an email.
6. **Results.** The results page shows current monthly spend, optimised monthly spend and annual savings; a per-line breakdown with a one-sentence reason; the top-3 model options per line; and a chart of each lever's contribution.
   - Savings over $1,000/month: Meterline is shown prominently.
   - Savings under $50/month, or an already efficient setup: the page says so honestly and offers a "tell me when prices drop" signup.
7. **Lead (optional).** The visitor can enter an email, with optional company, role and monthly LLM spend (a band or an exact amount). Over $1,000/month in savings, the form also offers a call with Meterline. The form includes a required "This is my own email address" box; it records a statement, not proof. The lead route validates the input, checks its per-IP rate limit, saves the lead in its own `leads` table linked to the report, and sends a Resend email with the report link. Leads and reports older than 12 months are deleted by a cleanup that runs on lead saves and on about 2% of report calls. A "tell me when prices drop" signup uses the same route but only saves the request; no alerts are sent yet.
8. **Share.** `/r/[id]` shows models, volumes and savings, with email and company stripped by design: they live only in `leads`, which no page reads. It serves a dynamic Open Graph image with the savings figure, plus Twitter/X card tags, and a CTA back to Home. Unknown IDs get a real 404: `proxy.ts` checks the ID with one cheap query before the page starts streaming, and rewrites a missing one to the 404 page. Every report also carries `noindex`, and `robots.txt` blocks `/r/` and `/api/`.

## 3. Why this stack

- **Next.js + TypeScript.** Pages, server API routes and Open Graph image generation live in one project and one deployment. TypeScript is strongly preferred by the brief and gives typed workload lines shared between the form, the engine and the tests. Trade-off: server routes are serverless, so they keep no memory between requests and any counter must live in a database.
- **Neon Postgres.** On the brief's allowed list. The free compute suspends after about 5 minutes idle and wakes on the next request, so the deployed URL stays reachable without manual action. Trade-off: the first request after idle is slower.
- **Resend.** On the brief's allowed list for transactional email; one API call sends the report link. Trade-offs: free-plan quota (see section 5), and without a verified domain Resend delivers only to the account owner's own address. Everyone else sees the report link on screen.
- **Vercel Hobby.** Free hosting that fits Next.js directly. Trade-off: non-commercial use only, which suits an assignment.
- **Gemini API free tier.** Costs $0 for the single LLM task. Trade-off: free-tier limits are not fixed publicly and can change, so the app must work with AI off.

**My reasoning.** My main interest is backend work, so I chose the stack to keep the backend parts easy to see and change. Next.js let me keep pages and API routes in one project and one deploy, and I kept the real logic (the cost engine, the rate limiter, the database calls, the intake validation) as plain TypeScript in `lib/`, away from the pages. That way I can read, test and replace the backend pieces without touching the screens, and the tests need no browser, keys or network. I picked Postgres on Neon over Redis for the limit counters because the app already needs a database, so I learn and run one service instead of two, and I accepted the cost that every limited request writes to it (section 5 says what I would change at 10,000 reports a day). I used the Gemini free tier because it costs nothing, which makes the $5 a day limit easy to hold, and I made the app work with the AI off so a Google outage cannot take the whole tool down.

## 4. How LLM cost and latency are bounded

**Cost**
- The LLM is used in one place only: converting plain English into workload lines. All cost math is deterministic code.
- At most one LLM call per intake submission. One retry only after a Gemini 503 or 429, inside the same 10-second budget, so a call can't cost more than twice; any other failure falls back to the manual form.
- Maximum input length is 2,000 characters, enforced in the browser and again on the server before the call.
- Per-IP rate limit: 10 intake requests per hour. The calculate route gets 50 per hour; the lead form gets 5 per hour through the same limiter, and fails closed (503) if the limiter is down because it stores personal data and sends mail. Report emails are capped at 50 a day site-wide, under Resend's 100; past that, the lead is still saved and the link shown. Counters store an HMAC of the IP, never the raw IP.
- Hard daily cap of 200 LLM calls for the whole app, counted in Neon and reset at 00:00 UTC. The key's project has no billing, so the free tier costs $0. Model: `gemini-3.5-flash-lite` (3.8 Flash was overloaded in testing). Measured 18 Dec: about 1,000 prompt tokens and 200 output tokens per call, no thinking tokens. Worst case per call: about 1,500 input (2,000-character limit) + 2,048 max output. If billing were ever turned on, at $0.30 in / $2.50 out per 1M (Gemini pricing page, read via a fetched summary, to re-check), that's about $0.0056 per call, or $1.11/day at the 200-call cap: under the brief's $5/day.
- Visitors from the EEA, Switzerland and the UK skip the AI and use the manual form: Gemini's terms allow only paid services for users there.
- **When the cap is hit:** the intake route skips the LLM and returns a message, and the visitor uses the manual form. Calculation, results, saving and sharing keep working.

**Latency**
- The LLM call has a 10-second timeout (route `maxDuration` 15 s). On timeout, the visitor gets the manual form with the extracted fields left empty.
- The cost engine is deterministic and needs no external call beyond saving the report. Assumption: engine runs in the calculate server route.
- The first request after Neon's idle suspend is slower. Assumption: the UI shows a loading state during that request.

## 5. What changes at 10,000 reports/day

What breaks first, and the change for each:

1. **LLM limits.** If most reports use intake, that is about 10,000 LLM calls/day. Gemini free-tier limits are not fixed publicly and would likely be exceeded, and our own daily cap would trip early. Change: move to a paid tier with a provider-side spend limit, raise the daily cap to match a set budget, and keep the manual-form fallback. Assumption: a meaningful share of visitors uses the plain-English box.
2. **Rate-limit counters in Neon.** Every intake and lead request writes a counter row. At this volume that adds load to the main database. Change: move counters to a dedicated key-value store with expiry.
3. **Database connections.** Each serverless invocation can open its own connection. Change: use pooled connections and keep queries short.
4. **Email quota.** Resend's free plan allows 100 emails a day and 3,000 a month (pricing page, 19 Dec), and our own cap stops at 50 a day. Change: verify a domain, move to a paid plan and raise the cap. The lead is saved and the report link shown on screen even if the email fails.
5. **Open Graph image generation.** Generating the image on every share view repeats work. Change: generate once per report ID and cache it.
6. **Hosting plan.** Vercel Hobby is non-commercial and pauses when free usage is exceeded. Change: move to a paid plan before real traffic.

The engine itself is not a bottleneck at this scale: it does fixed arithmetic per workload line with no external calls. Assumption: price data ships with the app, not fetched per request.
