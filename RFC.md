# RFC: CutCost — LLM API savings estimator for creator-tool teams

**Status:** Draft · **Author:** Kartik Agrawal · **Reviewers:** none (self-reviewed) · **Date:** 16 Dec 2026 · **Updated:** 21 Dec 2026 (after two bug hunts)

Labels: [Decided] agreed · [Suggested] proposed, not explicitly agreed · [Rejected] dropped · [TBD] missing.

## 1. Summary

CutCost is a free web app built for the Credex Web Development Intern Round 1 take-home. A visitor describes their LLM API workload, in plain English or a form, and gets an instant, sourced estimate of what they spend and how much they could save. The app is a lead-generation tool for Meterline, a fictional company that sells committed-use LLM capacity. It targets teams building AI tools for creators. The deadline is 21 Dec 2026, 11:59 PM IST.

## 2. Background and problem

The brief says most teams building on LLM APIs pick one model at launch and never revisit it. They send simple jobs to frontier models and skip prompt caching and batch pricing, so their bill grows. Nobody on the team has time to work out which cheaper model would do the same job.

The tool must answer that question for free, and route high-savings users to Meterline. Many free LLM price calculators and bill analyzers already exist (found in web searches on 16 Dec), so a basic calculator alone will not stand out.

## 3. Goals and non-goals

**Goals [Decided, from the brief]**
- Ship all six MVP features: workload input, plain-English intake, cost engine, results page, lead capture with abuse protection, shareable report URL.
- Deliver a public repo, a live URL, and every required Markdown file.
- Keep all cost math deterministic; use an LLM only for intake.
- Meet Lighthouse mobile targets: Performance ≥85, Accessibility ≥90, Best Practices ≥90.

**Non-goals**
- Image or photo upload [Decided]: not in the brief, and it adds cost.
- Browser end-to-end tests [Decided]: the brief asks for 8+ automated tests, not E2E.
- User login [Decided]: the brief requires none.
- Bonus features before the MVP works end to end [Decided].

## 4. Proposal

Build CutCost as one Next.js + TypeScript app on Vercel, with Neon Postgres, Resend email, and the Gemini API free tier for intake [Decided]. The audience is teams building AI tools for creators: caption generators, script writers, thumbnail/title tools and video-summary apps [Decided].

The main angle is to separate quality-safe savings (caching, batch, the 20% discount) from riskier model changes [Suggested]. This comes from the observation that founders won't trade product quality for savings.

## 5. Design and implementation details

**Pages** [Suggested]: Home (plain-English box, manual form, review of AI-filled fields), Results, public `/r/[id]`, and a 404 page. The shared report links back to Home as the growth loop.

**Intake** [Decided]: Gemini turns text into workload lines as JSON, validated against a schema in code. Inferred fields are marked. On failure, timeout, invalid output, rate limit or daily cap, the app falls back to the manual form.

**Cost engine** [Decided]: deterministic. The lever order per line is:
1. Routing OR full downgrade, whichever saves more within the quality requirement. Never both, because both decide which model handles the same requests.
2. Batch pricing on the deferrable share, priced on the chosen model.
3. Prompt caching on the repeated prefix, priced on the chosen model.
4. Meterline's flat 20% committed discount, applied last.

"Must stay frontier" lines get no routing or downgrade [Suggested]. Routing also starts only from a model that already meets the quality need, so a model rated below it is never sent to a smaller one [Decided, 21 Dec].

Four rules keep the numbers honest [Decided, 21 Dec, after a bug check]:
- **Cache minimum.** A repeated prefix shorter than the provider's minimum (512 tokens on Claude, 1,024 on OpenAI, 4,096 on Gemini, 64 on Mistral) gets no caching saving.
- **Long prompts.** Prompts over a provider's threshold use its higher rate (Haiku 5.5 over 100k tokens, OpenAI over 272k). A model whose context can't hold the prompt is never suggested.
- **Batch only when it wins.** Where batch and caching don't stack, batch is used only if it costs less than caching alone, so more deferrable traffic can never raise the cost.
- **Conservative where a page is silent.** Groq, GPT-6 and Gemini 2.5 Flash-Lite don't state their cache minimum per model, so the safe end of the range is used. These are listed in PRICING_SOURCES.md.

**Routing split defaults** [Decided]: these are the shares of requests sent to a small model, adjustable with a slider and labelled as assumptions. Classification 70%, summarisation 50%, chat 60%, RAG 30%, code 20%, agentic 10%. Sources are in MODEL_TIERS.md; chat's 60% is backed by RouteLLM.

**Prices and tiers** [Decided, Phase 2]: 16 current models from 6 providers (OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq as the hosted open-weight provider), each price traced to the provider's official page in PRICING_SOURCES.md and mirrored in `lib/pricing.ts`. DeepSeek and Groq each sell only two priced models. DeepSeek uses peak prices. Where a provider does not state whether batch and caching stack (Gemini, Mistral), the engine does not stack them. Quality tiers per task type are in MODEL_TIERS.md, based on each provider's own positioning, with judgment marked.

**Results bands** [Decided, from the brief]: savings over $1,000/month show Meterline prominently. Savings under $50/month, or an efficient setup, are reported honestly with a price-drop signup.

**Storage** [Suggested]: the report is saved in Neon at Calculate time with no personal data. The email attaches a lead later. Rate-limit and cap counters also live in Neon.

**Abuse protection** [Decided]: per-IP rate limiting (10 intake, 50 calculate per hour, IPs stored as an HMAC), a 2,000-character input limit, a daily cap of 200 LLM calls, and a 10 s LLM timeout. See PHASE5_PLAN.md.

## 6. Decision log

| Decision | Status | Reason | Source |
|---|---|---|---|
| Name: CutCost | Decided | Clear, fits creator audience; no existing product found | Web search 16 Dec |
| Audience: AI tools for creators | Decided | Pay per token, price-sensitive, narrow | User choice |
| Next.js + TypeScript | Decided | One project for pages, routes, OG images; TS preferred | Brief constraints |
| Neon Postgres | Decided | Free; no manual pause, unlike Supabase | Neon/Supabase docs |
| Resend, Vercel Hobby | Decided | Free tiers fit an assignment | Vendor docs |
| Gemini free tier for intake | Decided | Free; app works with AI off | User choice |
| Lever order above | Decided | Avoids double-counting | Brief: "don't double-count" |
| Chat split 60% | Decided | RouteLLM result | MODEL_TIERS.md |
| Frontier lines skip routing | Suggested | Quality requirement | ARCHITECTURE prompt default |
| Save report at Calculate | Suggested | Share works without email | ARCHITECTURE prompt default |
| Counters in Neon | Suggested | Serverless keeps no memory | ARCHITECTURE prompt default |
| Repo private until submission | Decided | User choice; must be public to submit | User choice |
| 7-phase plan, committed | Decided | Risky work first | PLAN.md |
| Groq as hosted open-weight provider | Decided | Only one of Groq/Together/Fireworks that publishes a batch discount and states batch+cache stacking | Groq docs, 17 Dec |
| Two models for DeepSeek and Groq | Decided | Only two current models have public prices | Provider pages, 17 Dec |
| DeepSeek at peak prices | Decided | Off-peak is half price; peak avoids overstating savings | DeepSeek pricing page |
| "Already efficient" = under 5% saved before the committed discount | Decided | The 20% discount means no report ever shows $0 saved | PHASE4_PLAN.md, 18 Dec |
| $50–$1,000/month: plain savings + one quiet Meterline line | Decided | Honest without overselling | PHASE4_PLAN.md, 18 Dec |
| Price-drop and report email forms shown disabled until Phase 6 | Decided | Store emails only once the lead route has its rate limit | Brief: abuse protection on the lead form |
| Visual style: pitch deck palette, Space Grotesk + Inter | Decided | Orange = today, green = saved; pitch and product match | PHASE4_PLAN.md, 18 Dec |
| Calculate = Route Handler, zod schema, Neon HTTP driver | Decided | JSON list of lines; one schema for form, route and intake; one query per request | Next 16 docs, Neon README |
| Calculate route capped at 20 lines and 50 KB, no per-IP limit yet | Decided | Brief requires limits on lead + LLM routes only; revisit in Phase 5 | PHASE4_PLAN.md, 18 Dec |
| Unstated batch+cache stacking = no stack | Decided | Conservative; avoids double-counting | Brief: "don't double-count" |
| Intake limits: 2,000 chars, 10/IP/hour, 200 calls/day, 10 s timeout | Decided | Under $5/day even at 2027 paid prices; real users stay well under | PHASE5_PLAN.md, 18 Dec |
| Per-IP limit on calculate: 50/hour | Decided | Stops anyone filling the reports table; raised from 30 on 21 Dec because a shared network could hit 30 | PHASE5_PLAN.md, 18 Dec; lib/schema.ts |
| IPs stored as HMAC with a secret | Decided | A plain hash of an IPv4 address can be reversed | PHASE5_PLAN.md, 18 Dec |
| EEA/CH/UK visitors skip the AI | Decided | Gemini free-tier terms allow only paid services for users there | Gemini API terms, 18 Dec |
| AI fill replaces form lines, with a restore link | Decided | The example line would otherwise get calculated by mistake | PHASE5_PLAN.md, 18 Dec |
| Gemini endpoint: smoke-test, prefer Interactions API | Decided | Docs moved recently; field names unconfirmed | Gemini docs, 18 Dec |
| Phase 5 in three commits | Decided | Clearer git history | PHASE5_PLAN.md, 18 Dec |
| Lead form: spend and role as a select or typed value, both optional | Decided | People can pick or write; bands stay easy to sort | PHASE6_PLAN.md, 21 Dec |
| Lead limits: 5/IP/hour, 50 emails/day site-wide, fail closed | Decided | Route stores personal data and sends mail; Resend free plan stops at 100/day | PHASE6_PLAN.md, 21 Dec |
| Resend shared sender, no own domain | Decided | No domain owned; link always shown on screen | PHASE6_PLAN.md, 21 Dec |
| Call offer = checkbox, only over $1,000/month savings | Decided | Meterline is fictional, so no real calendar | Brief: "offered a call with Meterline" |
| Price-drop signup shares the lead route and table | Decided | One set of limits covers both | PHASE6_PLAN.md, 21 Dec |
| Leads kept 12 months or until deletion is requested | Decided | Stated under the form and in the FAQ; deleted automatically by purgeExpired() (on lead saves and ~2% of reports); deletion on request is by hand | lib/db.ts, 21 Dec |
| `metadataBase` from Vercel's production URL; built-in font on the OG image; unknown report = real 404 from `proxy.ts`, and `noindex` on every report | Decided | Correct share links; Cache Components sends 200 before the page's own lookup, so the check runs first in a proxy | PHASE6_PLAN.md, 21 Dec |
| Tiers from provider positioning | Decided | No shared leaderboard checked for these exact versions; judgment marked | MODEL_TIERS.md |
| No caching below the provider's minimum prefix | Decided | Savings can't happen on a prefix the provider won't cache; a 400-token prompt showed about $1,350/month of false savings | Provider caching pages, 21 Dec |
| Higher price for long prompts; skip models that can't hold the prompt | Decided | Haiku 5.5 is 5× above 100k tokens, OpenAI above 272k; a 200k prompt was priced about 5× too low | Provider pricing and model pages, 21 Dec |
| Batch used only when it beats caching alone | Decided | Without it, marking more traffic as deferrable could raise the "optimised" cost | Bug check, 21 Dec |
| No routing from a model below the quality need | Decided | The report would send a below-need model's traffic to an even smaller one without warning | Bug check, 21 Dec |
| Recommend by cost after batch and caching, not list price | Decided | A random-workload test found about 1 in 27 reports recommending a model while a cheaper one sat in its own options table | EVAL_REPORT.md bug A, 21 Dec |
| Show the keep-your-model routing cost beside a full model switch | Decided | A team may prefer to keep its model for hard requests; the report priced only the winner | 21 Dec |
| Form starts empty, with no sample workload | Decided | Pressing the button untouched gave a confident report on a workload nobody has | EVAL_REPORT.md bug E, 21 Dec |
| "This is my own email address" box; no email verification | Decided | Verification needs working email delivery, which needs a verified domain; the box records a statement only | EVAL_REPORT.md bug D, 21 Dec |
| Retention enforced by cleanup on lead saves and ~2% of report calls | Decided | No cron job needed; deletion on request stays manual | EVAL_REPORT.md bug C, 21 Dec |
| Reset the form's "Calculating…" state on return; hide undo once a line is added | Decided | Next.js keeps the hidden page's state, so the button stayed disabled after a report | Next.js preserving-UI-state guide, 21 Dec |

## 7. Alternatives considered

- **Generic founders as audience** [Rejected]: founders won't compromise product quality for savings.
- **BTech students** [Rejected]: mostly free tiers, not paying API customers.
- **Photo/video editors** [Rejected]: they pay subscriptions, not LLM APIs, so off-brief. Reframed to creator-tool builders.
- **Supabase** [Rejected]: free projects pause after one week idle, and the live URL must be reachable.
- **Python backend** [Rejected]: allowed, but needs justification; TypeScript is preferred.
- **Image upload** [Rejected]: not required, not a listed bonus.
- **Paste-your-bill analyzer as the main angle** [Rejected]: several such tools already exist.
- **Margin check for founders** [Suggested, not chosen]: kept as future scope.
- **Together AI or Fireworks as the open-weight provider** [Rejected]: no batch discount or stacking statement published on their pricing pages (17 Dec).
- **Llama on Groq** [Rejected]: listed as "Contact Sales", no public price.
- **Chat split at 40%** [Rejected]: RouteLLM suggests small models handle far more chat; raised to 60%.
- **No PLAN.md** [Rejected]: initially skipped as overlapping ARCHITECTURE.md; later created and committed.

## 8. Risks and trade-offs

- **Customer conversations:** 3 real ones are mandatory, and invented ones are an instant rejection. The user said there is no time for them. This is the highest risk.
- **Time:** about 5 days left; commits needed on 5 of 6 days.
- **Price accuracy:** every price now comes from official pages, but some are derived from stated multipliers (OpenAI cache writes, Groq cache and batch, Mistral batch), Gemini 3.8 Flash doubles on 1 Jan 2027, and prices must be re-checked before submission. They spot-check.
- **Cache minimums and context sizes** (added 21 Dec): the Groq, GPT-6 and Gemini 2.5 Flash-Lite minimums are not stated per model, so the safe end of the range is used. If a provider's real minimum is lower, savings are slightly understated, never overstated.
- **Known wording issues, not fixed:** equal prices read "$0.00/month cheaper", a line with zero requests says "already the cheapest model", and the form error banner stays after the bad line is removed.
- **Tier placements** rest on provider positioning, not a shared benchmark; a reviewer could challenge cross-provider equivalence.
- **Routing percentages** are judgment backed by limited benchmarks; RAG has no direct source. The SWE-Dev figures first cited from a blog were wrong and have been replaced with the paper's.
- **Gemini free-tier limits** are not published as fixed and can change. Free-tier data may be used by Google (to verify).
- **Neon cold start** makes the first request after idle slower.
- **Vercel Hobby** is non-commercial only.
- **AI-generated code:** the brief penalizes a codebase generated in one shot, and AI tool use must be disclosed.

## 9. Open questions

| Question | Owner |
|---|---|
| ~~Who are the 3 customer conversations with?~~ Answered: R. (my brother), A. and K. (friends), all on subscriptions, not per-token APIs; see CUSTOMER_CONVERSATIONS.md | Decided |
| ~~How will we work: user codes with Claude teaching, or Claude scaffolds?~~ Answered: Claude Code writes and I decide and review; see RETRO.md question 4 | Decided |
| ~~Exact limits~~ Answered: 2,000 chars, 10 intake/IP/hour, 50 calculate/IP/hour (raised from 30), 200 LLM calls/day, 10 s timeout | Decided |
| ~~Results message for $50–$1,000/month savings~~ Answered: plain savings + one quiet Meterline line | Decided |
| ~~Visual style~~ Answered: pitch deck palette and fonts | Decided |
| ~~BUILD_LOG Day 1: 15 or 16 Dec?~~ Answered: 16 Dec | Decided |
| ~~Do batch and caching stack, per provider?~~ Answered in PRICING_SOURCES.md: Anthropic yes (stated), OpenAI yes (inferred), Groq no (stated), Gemini and Mistral unverified (engine does not stack), DeepSeek has no batch | Decided |
| ~~Confirm RouteLLM and SWE-Dev numbers in the original papers~~ RouteLLM: 13.40% GPT-4 calls at CPT(50%), 95% is the caption's score note. SWE-Dev: blog numbers wrong, replaced with paper's (Table 7 32B row still to confirm in the PDF) | Decided |

## 10. Rollout and success criteria

**Rollout** [Decided, PLAN.md]: seven phases, 16–21 Dec:
1. Foundation and outreach
2. Prices and tiers
3. Cost engine
4. Form and results
5. AI intake and abuse protection
6. Leads, sharing and quality
7. Docs and submit

The repo goes public before submission.

**Success criteria** [Decided, from the brief]:
- All six MVP features work on the live URL.
- CI is green on the latest commit, with 8+ tests (5+ on the engine, including a no-double-count test; 2+ on LLM validation).
- Lighthouse targets are met.
- Commits fall on 5+ distinct days.
- All required files are present.
- The Google Form is submitted before the deadline.

## 11. Feedback requested

1. Is the lever order defensible to an engineer who manages an LLM budget?
2. Should "must stay frontier" lines really skip routing entirely?
3. Are the routing split defaults reasonable, especially RAG at 30% with no direct source?
4. Is "quality-safe savings for creator-tool teams" a strong enough angle to stand out?
5. How can 3 real customer conversations fit into the remaining days?
