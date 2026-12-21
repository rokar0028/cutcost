# CutCost

**Cut your LLM bill. Keep your quality.**

CutCost is a free web app that shows teams what they spend on LLM APIs, what they could spend, and where each saving comes from. You describe your workload in plain English or fill in a form, and get a report with sourced prices and a link you can share. It is built for small teams that sell AI tools to creators, and it finds leads for Meterline, a fictional company that sells discounted LLM capacity.

**Live app:** https://credex-assignment-black.vercel.app

**Demo video:** [90-second walkthrough of the live app](https://github.com/rokar0028/cutcost/blob/main/docs/demo.mp4) (captions, no sound)

**Example report:** https://credex-assignment-black.vercel.app/r/FGIFUs3oy5Kv

## Screenshots

**1. Describe your workload**

![Home page with a plain-English box for describing an LLM workload](docs/home.png)

**2. AI fills in the form and marks what it guessed. You check it before anything is calculated.**

![Two workloads filled in by AI, with guessed fields marked "AI guess"](docs/ai-fill.png)

**3. See what you could save**

![Report showing $808 a month today, $520 optimised and $3,457 in annual savings](docs/report.png)

**4. See where each saving comes from**

![Savings split by lever, and the top three model options for a workload](docs/levers.png)

**5. Share it: every report link gets its own preview image**

![Link preview image showing the annual savings figure](docs/share-image.png)

## Quick start

You need Node.js 24 and a free [Neon](https://neon.com) Postgres database.

```bash
git clone https://github.com/rokar0028/cutcost.git
cd cutcost
npm ci
cp .env.example .env.local     # then fill in the values below
npm run dev                    # http://localhost:3000
```

Create the tables once by running [`db/schema.sql`](db/schema.sql) in Neon's SQL editor.

| Variable | Needed for | Without it |
|---|---|---|
| `DATABASE_URL` | Saving and opening reports | Reports can't be saved |
| `IP_HASH_SECRET` | Rate limits. Any long random string | The AI box and email form are switched off |
| `GEMINI_API_KEY` | Plain-English box | The manual form still works |
| `RESEND_API_KEY` | Emailing the report link | The link is shown on screen instead |

```bash
npm test           # 141 tests, no keys or network needed
npm run lint
npm run typecheck
npm run build
```

**Deploy:** import the repo in Vercel, add the four variables under Settings → Environment Variables, and deploy. Every push to `main` redeploys the site.

## Decisions

1. **AI fills in the form, but never does the maths.** The LLM only turns a description into form fields. Its reply is checked against a schema, and the visitor reviews it before calculating. The cost engine is plain, tested code, so the same input always gives the same answer. The cost: visitors have one extra step.

2. **Savings are applied one after another, not added up.** The order is cheaper model or routing, then batch, then caching, then Meterline's 20%. Each works on what the last one left, and where a provider doesn't say that batch and caching combine, we don't combine them. A cheaper model and routing are alternatives, so the report uses whichever costs less; when that is a full switch, it also shows what keeping your model and routing only the easy requests would cost. The trade-off: our totals look smaller than those of a tool that adds every discount together.

3. **Gemini's free tier for the AI box.** It costs nothing, so no visitor can run up a bill, and there is still a cap of 200 calls a day. The cost: it is sometimes overloaded, and Google may use the text to improve its products. Its terms also rule out users in the EEA, Switzerland and the UK. The app says so on the page, and all of these cases lead to the manual form.

4. **Reports are saved without an email.** Every report gets a public link at once, and an email is only asked for after the results. Personal details sit in a separate table that no page reads. The cost: we get fewer leads than if we hid the results behind an email form.

5. **Rate limits live in Postgres, not Redis.** The app already has a database, so this adds no new service. IP addresses are stored only as keyed hashes. The cost: each limited request writes to the main database, which would need to change at high traffic (see [ARCHITECTURE.md](ARCHITECTURE.md)).

## Known limits

- **Report emails only reach the site owner.** I don't own a domain, and Resend's shared sender delivers only to the account's own address. Other visitors are shown their report link on screen.
- **Price-drop alerts aren't built.** The form saves the request and says alerts aren't live yet.
- **Emails aren't verified.** The lead form asks visitors to tick "This is my own email address", but that is a statement, not proof. Real confirmation needs working email delivery, which needs a verified domain.
- **Leads and reports are deleted after 12 months** by a small cleanup that runs when a lead is saved and on about 2% of report calls, not by a scheduled job. Deletion on request is by hand.

## More

| | |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | System diagram, data flow, limits, scaling |
| [PRICING_SOURCES.md](PRICING_SOURCES.md) | Every price, with its official link and date |
| [MODEL_TIERS.md](MODEL_TIERS.md) | Which models count as "good enough" for each task, and why |
| [PROMPTS.md](PROMPTS.md) | The full AI prompt and what didn't work |
| [TESTS.md](TESTS.md) | Every automated test |
| [GTM.md](GTM.md), [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md), [METRICS.md](METRICS.md), [LANDING_COPY.md](LANDING_COPY.md) | The business side |
| [BUILD_LOG.md](BUILD_LOG.md) | What happened each day |
| [RETRO.md](RETRO.md) | What went wrong, what I changed, how I used AI |
