# PHASE 1 PLAN — Foundation and outreach (Wed 16 Dec 2026)

Source: PLAN.md Phase 1 + your brief. Anything marked **DECIDE** is yours to pick. Anything marked *(suggestion)* is mine, not a fact from the brief PDF.
All commands are PowerShell, run from `C:\Users\Admin\Desktop\credex-assignment` unless stated.
🔐 = a secret appears here. Secrets live only in environment variables (`.env.local` locally, Vercel project settings online). Never in git, chat, BUILD_LOG.md or screenshots.

**Done when:** live URL opens · CI green on latest commit on main · outreach sent · BUILD_LOG.md has today's entry · nothing secret committed.

---

## Step 1 — Outreach (do first: replies take time)

- [ ] **DECIDE: who the 3 conversations are with.** Need people who pay for LLM APIs, ideally teams building AI tools for creators. Options: (a) people you already know; (b) small teams whose AI-for-creators product you found yourself and can message publicly; (c) a mix. Write the 3 (or more, in case some don't reply) in a **local note outside the repo** (real names in a public repo is a privacy risk; CUSTOMER_CONVERSATIONS.md comes in Phase 6).
- [ ] Send the message below to each. Edit the brackets.

```
Hi [name],
I'm building a free tool that shows teams how much they could save on LLM API bills without losing quality. I saw you're building [their product] and figured you pay for LLM APIs.
Could I ask you a few questions about how you choose and pay for models? 10–15 minutes, on a call or by chat, whenever suits you. I'm not selling anything.
Thanks, [your name]
```

- **Expected:** 3+ messages sent. **Verify:** each shows as sent in the app you used; the note lists name, date sent, channel.

## Step 2 — Decisions (2 min, no commands)

- [ ] **DECIDE: how I work with AI coding tools** (disclosed later in RETRO.md Q4). Write 2–3 lines in your local note, e.g. what you let the AI write, what you write yourself, how you check its output. Verify: the lines exist.
- [x] **DECIDE: BUILD_LOG Day 1 = 15 Dec (Hours worked: 0, with reason) or 16 Dec.** *(suggestion)* PLAN.md's Definition of done says "all 6 days"; 16–21 Dec is 6 days, so 16 Dec = Day 1 fits. Using 15 Dec means writing a 0-hours entry with an honest reason.
- [x] **DECIDE: package manager.** npm is installed; pnpm is not. *(suggestion)* use npm, nothing to install. This plan assumes npm.
- [x] **DECIDE: what to do with the uncommitted `RFC.md`.** Options: commit it now, or leave untracked. Check what it is first: `git status --short`.

## Step 3 — Scaffold Next.js + TypeScript without overwriting your Markdown

`create-next-app` refuses non-empty folders, so scaffold in a temp folder, then copy in.

- [x] Scaffold in temp (`--help` lists flags; if one is rejected, drop the flags and answer the prompts: TypeScript yes, ESLint yes, App Router yes, npm):

```powershell
New-Item -ItemType Directory -Force "$env:TEMP\scaf" | Out-Null; Set-Location "$env:TEMP\scaf"; npx create-next-app@latest cutcost --ts --eslint --app --use-npm
```

- [x] Copy into the repo, skipping `.gitignore` (yours is kept), `README.md` (written in Phase 7), `.git` and `node_modules`:

```powershell
Set-Location C:\Users\Admin\Desktop\credex-assignment; robocopy "$env:TEMP\scaf\cutcost" . /E /XD .git node_modules /XF .gitignore README.md
```

(robocopy exit codes 0–7 mean success.)

- [x] Merge any extra ignore lines from the scaffold into your `.gitignore`:

```powershell
$ours = Get-Content .gitignore; Get-Content "$env:TEMP\scaf\cutcost\.gitignore" | Where-Object { $_ -and $_ -notmatch '^#' -and $ours -notcontains $_ } | Add-Content .gitignore
```

- [x] Install and run:

```powershell
npm install
```
```powershell
npm run dev
```

- **Expected:** dev server prints a local URL (normally http://localhost:3000); page loads. Stop with Ctrl+C.
- **Verify:** `git status --short` shows new app files + `PHASE1_PLAN.md`, and **no changes** to ARCHITECTURE.md, MODEL_TIERS.md, PLAN.md. Also `git check-ignore -v .env.local` prints a matching rule. Look through the list for unexpected scaffold files (e.g. extra docs) and delete any you don't want.

## Step 4 — Tests and CI

- [x] **DECIDE: test runner.** Options: Vitest, Jest. *(suggestion)* Vitest, lighter with TypeScript. Commands below assume Vitest.
- [x] Install, add scripts and a placeholder test:

```powershell
npm i -D vitest
```
```powershell
npm pkg set "scripts.test=vitest run" "scripts.typecheck=tsc --noEmit"
```
```powershell
New-Item -ItemType Directory -Force tests | Out-Null; Set-Content tests\placeholder.test.ts "import { expect, test } from 'vitest';`ntest('placeholder', () => { expect(1 + 1).toBe(2); });"
```

- [x] Check the lint script exists: `npm run` lists scripts. If there's no `lint` script, add one for ESLint (**DECIDE** the exact command from the scaffold's ESLint setup).
- [x] Run all three locally. **Expected:** each exits clean (placeholder test: 1 passed).

```powershell
npm run lint; npm run typecheck; npm test
```

- [x] Create `.github/workflows/ci.yml` *(Node 24 matches your local v24.21.0; check the current major tag of each action on its GitHub page)*:

```powershell
New-Item -ItemType Directory -Force .github\workflows | Out-Null
```
```yaml
name: CI
on:
  push:
    branches: [main]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test
```

- [ ] Commit and push (first push of the app; check for secrets first):

```powershell
git status --short
```
```powershell
git add -A; git commit -m "chore: scaffold Next.js app with CI and placeholder test"; git push
```

- **Verify:** `gh run watch` (pick the run) ends in success, or `gh run list --limit 1` shows `completed success`. If red: `gh run view --log-failed`, fix, push again.

## Step 5 — Deploy to Vercel Hobby

- [ ] **DECIDE: GitHub integration or Vercel CLI.** *(suggestion)* GitHub integration: no CLI to install, redeploys on every push. CLI would need installing first (not installed). Steps below = integration.
- [ ] 🔐 Browser: vercel.com → sign up / log in **with GitHub** (rokar0028) → Add New → Project → import `rokar0028/cutcost` (if the repo isn't listed, grant Vercel access to it when GitHub asks; it's private) → pick the **Hobby** plan if asked → framework should show Next.js → Deploy. (Labels may differ slightly.) Login is yours to enter; don't paste passwords anywhere.
- **Expected:** build finishes; Vercel shows a `*.vercel.app` URL.
- **Verify:** open that URL in a private/incognito window: the Next.js starter page loads. Write the URL in your local note and BUILD_LOG.
- [ ] Check CI is still green after this (Vercel doesn't change the repo).

## Step 6 — Create Neon, Resend and Gemini accounts

You create each account and enter any password/verification yourself. For every key: copy once, paste straight into `.env.local` and Vercel, never anywhere else.

| Service | Create | Key to copy | Env var name *(DECIDE; suggestion)* |
|---|---|---|---|
| Neon (Postgres) | Sign up, create a project | 🔐 connection string | `DATABASE_URL` |
| Resend (email) | Sign up, create an API key | 🔐 API key | `RESEND_API_KEY` |
| Gemini API (free tier) | Sign in with Google at Google AI Studio, create an API key | 🔐 API key | `GEMINI_API_KEY` |

- [ ] Create `.env.local` in the repo root (gitignored by `.env*.local`):

```powershell
notepad .env.local
```

Contents (replace values; no quotes needed, no `NEXT_PUBLIC_` prefix, because that would expose them to the browser):

```
DATABASE_URL=...
RESEND_API_KEY=...
GEMINI_API_KEY=...
```

- [ ] Vercel: project → Settings → Environment Variables → add the same 3 (leave the "sensitive"/hidden option on if offered) → save. Redeploy only if you want them live now (nothing reads them until Phase 4–6).
- **Verify:** `git status --short` does **not** list `.env.local`; `git check-ignore -v .env.local` prints a rule. Nothing key-shaped appears in `git diff --cached`.
- Note for later: Gemini free tier may use your data to improve Google products — goes in the FAQ (decision from earlier).
- Not decided here: Resend sending domain/from address. Check in Phase 6 what an unverified setup allows.

## Step 7 — BUILD_LOG.md

- [ ] Create `BUILD_LOG.md` with this exact format (set N and date per your Step 2 decision; example uses 16 Dec = Day 1). Fill in Hours worked at the end of the day.

```
## Day 1 — 2026-12-16
**Hours worked:** X
**Shipped today:** Next.js + TypeScript scaffold, CI workflow with placeholder test, Vercel deploy, Neon/Resend/Gemini accounts, customer outreach sent to N people.
**Learned:** ...
**Stuck on:** ...
**Tomorrow:** Phase 2 — collect prices from 6+ providers, write PRICING_SOURCES.md, finish MODEL_TIERS.md.
```

If Day 1 = 15 Dec: heading `## Day 1 — 2026-12-15`, `**Hours worked:** 0 — <your honest reason>`, then today becomes `## Day 2 — 2026-12-16`.
- **Verify:** headings and 5 bold labels match the template exactly. Don't put keys, emails or real customer names in it.

## Step 8 — End-of-day commit and push

```powershell
git status --short
```
```powershell
git add -A; git commit -m "docs: add Phase 1 build log and plan"; git push
```

(Use `chore: scaffold Next.js app with CI and Vercel deploy` from PLAN.md instead if this is your only commit today.)

- **Verify:** `gh run list --limit 1` shows success for this latest commit; live URL still opens; `git log -1 --stat` shows no `.env*`.

---

## End-of-day checklist

1. [ ] Outreach sent to 3+ people; replies tracked in a local note.
2. [ ] Live Vercel URL opens in a fresh/incognito window.
3. [ ] `gh run list --limit 1` = success on the latest commit on main.
4. [ ] BUILD_LOG.md has today's entry in the exact format; Hours worked filled in.
5. [ ] `.env.local` not in git; all 3 keys only in `.env.local` and Vercel; commit pushed.

## Could block Phase 2 tomorrow (prices, tiers, cost engine)

- Provider price pages that are hard to read, behind login, or that have changed; the hosted open-weight provider (6th) is **not yet chosen** (DECIDE).
- Unknown whether batch and caching discounts stack, per provider; must be checked on each pricing page.
- MODEL_TIERS.md "To verify" list: RouteLLM and SWE-Dev numbers still unverified, and tiers need a source each.
- CI red or Vercel build failing from today (fix before building on it).
- Zero outreach replies by tomorrow: Phase 4 needs conversation 1; send reminders or widen the list.
- Env var names/keys not set in Vercel (only matters from Phase 4+, but easiest today).
