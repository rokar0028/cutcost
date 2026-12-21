# TESTS.md — CutCost

141 automated tests in 20 files, run with Vitest. They need no API keys, database or network: Neon, Gemini and Resend are replaced with fakes.

## How to run

```bash
npm ci
npm test                                # all tests
npx vitest run tests/engine.test.ts     # one file
npx vitest run -t "double-counted"      # one test by name
```

CI runs lint, type-check and all tests on every push to `main` (`.github/workflows/ci.yml`).

## What the brief asks for

| Requirement | Where |
|---|---|
| 5+ tests on the cost engine | `tests/engine.test.ts` (15 tests) |
| One proving levers aren't double-counted | `tests/engine.test.ts`: "4. levers are not double-counted: caching is priced on the new model, and savings sum to the total" |
| 2+ tests on validating LLM output | `tests/intake.test.ts` (8 tests), plus the "invalid" case in `tests/intake-route.test.ts` |

## Every test

### `tests/engine.test.ts` (15)

Cost engine: list prices, lever order, model choice, totals.

- 1. current cost from list prices; frontier line only gets the 20% committed discount
- 2. frontier line keeps its model; batch then caching apply
- 3. downgrade picks the cheapest model that meets the quality need
- 4. levers are not double-counted: caching is priced on the new model, and savings sum to the total
- 5. routing is used when no cheaper qualifying model exists
- 6. a line already on the cheapest model gets no model change and no pricier option shown as savings
- 7. zero requests gives zero everywhere, no NaN
- 8. no caching saving when the repeated prefix is shorter than the provider minimum
- 9. prompts over a provider's long-prompt threshold are priced at the higher rate, and models that cannot hold them are not offered
- 10. batch is used only when it beats caching alone, so more deferrable traffic never raises the cost
- 11. a model already below the quality need is not routed to a smaller one
- report totals and annual savings add up across lines
- invalid input is refused
- every priced model has a tier entry for every task type
- reason never claims a model meets a quality need its tier is below

### `tests/intake.test.ts` (8)

Validating LLM output before it reaches the form.

- turns a valid reply into form lines that pass the calculate schema, keeping what was inferred
- marks values the description never states, even when the model forgets to
- rejects a model that is not in the price list
- rejects a share given as a percent instead of 0–1
- rejects non-JSON, truncated JSON and missing fields
- reports "empty" when the description had no workload
- trims an over-long label instead of failing (Gemini ignores maxLength)
- offers Gemini exactly the models the engine prices

### `tests/intake-route.test.ts` (11)

`POST /api/intake`: limits, daily cap, timeout, fallbacks.

- returns validated lines for a good Gemini reply
- falls back with "invalid" when Gemini returns data that fails the schema
- rejects text over 2,000 characters before any limit or LLM call
- stops at the per-IP limit and at the daily cap without calling Gemini
- falls back with "timeout" when Gemini is too slow
- works as "disabled" with no API key or the kill switch on (AI turned off)
- is "disabled" without IP_HASH_SECRET, so the LLM is never called without the limiter
- says "busy" when Gemini answers 503 or 429, and "error" for other HTTP failures
- really aborts a hanging Gemini call with the timeout signal
- rejects a body that is not JSON text with "bad_request"
- skips the AI for EEA, Swiss and UK visitors

### `tests/calculate-route.test.ts` (7)

`POST /api/calculate`: validation, saving, rate limit.

- returns 429 past the per-IP limit and saves nothing
- still calculates if the limiter is down (fails open)
- returns an id for valid input and saves input and result
- stores exactly what the engine calculates
- rejects invalid input with 400 and saves nothing
- returns 500 with a plain message when saving fails
- rejects oversized bodies with 413

### `tests/lead-route.test.ts` (9)

`POST /api/lead`: saving, email, limits, privacy.

- saves the lead, emails the report link and marks it emailed
- rejects bad input before counting or saving
- returns 404 for an unknown report
- returns 429 over the limit and fails closed if the limiter is down
- keeps the lead when the email fails or the daily cap is hit
- gives the daily email slot back when the send fails, and purges expired data on save
- rejects a lead that did not confirm the address is their own
- sends no email for a price-drop signup
- never logs the email address, even when the database error contains it

### `tests/lead-schema.test.ts` (11)

Lead form input rules.

- needs only an email, a kind and a report
- derives the band from an exact amount, at each edge
- keeps typed role text only for "Other"
- rejects { email: 'nope' }
- rejects { reportId: '../etc' }
- rejects a company name over 100 characters
- rejects { role: 'king' }
- rejects typed role text over 60 characters
- rejects { spendBand: 'lots' }
- rejects { spendUsd: -1 }
- rejects { spendUsd: 2000000000 }

### `tests/limits.test.ts` (3)

Rate limiter and IP hashing.

- hashes the client IP with the secret and never stores it raw
- uses UTC hour and day windows
- allows up to the limit, then refuses, with key and window as parameters

### `tests/db.test.ts` (4)

Saving and loading reports.

- saves with a random 12-character id, passing every value as a parameter
- rejects malformed ids without querying
- returns null for an unknown id and maps a found row
- fails clearly when DATABASE_URL is missing

### `tests/schema.test.ts` (6)

Workload input rules.

- accepts a valid line, with or without a routing override
- rejects an unknown model
- rejects a share above 100%
- rejects negative or non-numeric tokens
- rejects zero lines
- rejects more than 20 lines

### `tests/engine-rules.test.ts` (10)

Provider rules in the cost engine, each with a hand-worked expected number.

- Gemini does not stack batch with caching, and a prefix under its 4,096-token minimum is not cached
- DeepSeek has no batch API, so deferrable traffic saves nothing there; caching is priced at its own rates
- a routing share set by the visitor replaces the task default, and 0 turns routing off
- a frontier line is never moved to another model, however cheap one is
- shows at most 3 options, cheapest first, and always lists models that meet the quality need
- the committed discount is exactly 20% of what is left after the other levers
- a prompt above the context limit is refused as an option for models that cannot hold it
- never recommends a model while a cheaper one sits in its own table (3,000 random workloads)
- the keep-your-model routing alternative is shown, and costs more, when a full model switch wins
- the routing alternative is left out when routing is the pick, and when the need is frontier

### `tests/report-bands.test.ts` (6)

Which message a report gets, at each edge, and how money is shown.

- over $1,000/month saved goes to Meterline; exactly $1,000 does not
- under $50/month saved is lean; exactly $50 is not
- under 5% saved before the committed discount is lean, even above $50
- a report that costs more than it saves is lean
- headline says what was found, never more than the band allows
- usd shows cents under $100 and whole dollars above

### `tests/tiers.test.ts` (4)

Quality tiers match MODEL_TIERS.md.

- the three flagships of OpenAI, Anthropic and Google are frontier for every task
- small models are not allowed at all for agentic work
- Haiku 5.5 is good enough for classification but only "cheapest that works" for chat
- an unknown model has no tier, and the ranks run cheapest < good enough < frontier

### `tests/gemini-call.test.ts` (5)

The request sent to Gemini and how its answer is read (fake fetch, no key needed).

- sends the description as data with the fixed system prompt, JSON output and the schema
- joins the answer parts and drops "thought" parts
- returns an empty string when Gemini sends no candidates
- throws an error carrying the HTTP status, with nothing from the body
- the schema has none of the keywords that made Gemini answer 400, but keeps the structure

### `tests/email.test.ts` (3)

The report email (fake fetch).

- posts to Resend with the key, an idempotency key from the lead, and the report link
- mentions the call only when the visitor asked for one
- fails with the status only, never the response body that can repeat the address

### `tests/ui-render.test.tsx` (15)

What a visitor sees, rendered to HTML: home page, workload card, plain-English box, lead form, 404 page. These check content, labels and accessibility attributes. Clicks and typing are not simulated (no browser library is installed); those flows were checked by hand in a browser.

- home page: states the real number of models and providers, so the copy cannot go stale
- workload card: shows every field the engine needs, with percentages as 0 to 100
- workload card: lists every model, grouped by its provider, with the current one selected
- workload card: marks only the fields the AI guessed, in the label text
- workload card: shows the routing slider with the task default, and hides it for a frontier line
- workload card: uses the visitor's routing share instead of the default when one is set
- workload card: shows a field error next to its field and marks the field invalid
- workload card: offers Remove only when there is more than one workload
- workload card: leaves a number field empty, not "NaN", when it has no value yet
- plain-English box: caps the text at the server limit, shows the count, and says where the text goes
- lead form: asks for an email, and for company, role and spend only when emailing the report
- lead form: asks only for an email on the price-drop signup
- lead form: offers the call checkbox only when asked to
- lead form: states the retention period and how to have details deleted
- 404 page: tells the visitor what happened and links home

### `tests/pricing.test.ts` (1)

Price list has a source for every model.

- every model has a sourced, positive, internally consistent price, cache minimum, context size and long-prompt rule

### `tests/report-view.test.tsx` (5)

Report page and its three savings bands.

- renders the headline numbers and every line reason
- shows Meterline prominently above $1,000/month savings
- offers a call only above $1,000/month, and asks only for an email when the setup is lean
- uses the middle message between $50 and $1,000/month, and names where most of it comes from
- says so honestly when savings are small or the setup is already lean

### `tests/report-share.test.tsx` (3)

Link preview tags and share image.

- puts the savings figure in the preview title with a large Twitter/X card
- never claims savings for a lean setup or an unknown report
- draws a PNG for a known and an unknown report

### `tests/form-restore.test.ts` (6)

Restoring the form from browser storage.

- starts with one empty line, with no sample numbers, when nothing is saved or the JSON is corrupt
- keeps a valid saved workload exactly
- turns empty or missing numbers into empty fields and bad enums into defaults
- ignores a saved list that is empty or too long
- keeps well-formed entries and drops malformed ones instead of crashing
- returns no marks for missing, corrupt or array storage

## Fixes of 21 Dec (evaluation findings)

`tests/fixes.test.tsx` and two cases in `tests/intake-route.test.ts` (9 tests):
- A prompt too big for the current model's context window is flagged, names the workload, and is silent when everything fits.
- A model the app doesn't price (self-hosted Llama, another provider) adds a stand-in sentence to the note, written by code, and the extra field never reaches the engine.
- `robots.txt` blocks `/r/` and `/api/`.
- `proxy.ts` rewrites an unknown report id to a real 404, passes a known one, and lets the request through if the database check fails.
- Gemini 503 or 429 is retried once; a second failure shows "busy", and a 400 is never retried.
- The report page says what keeping the model and routing only the easy requests would cost.
