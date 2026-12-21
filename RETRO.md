# RETRO.md — CutCost

I drafted this with Claude Code from my session records, git history and docs, then checked it myself.

## 1. The hardest bug

**The AI box passed every test and failed every real request.**

On 18 Dec the plain-English box was built and its tests were green. Those tests used a recorded Gemini reply, because my API key wasn't set up yet. When I added the key, all six of my test descriptions failed with a 400 error.

**What we suspected.** I was working with Claude Code, which ran the checks. A small test request had already worked with the same key, so the key and the connection were fine. The difference was the schema: the small request used a tiny one, and the app sent the full one.

**What we tried.** The app only logged the status code, which didn't explain anything. So Claude sent the app's exact request again and read Gemini's full error: the schema "produces a constraint that has too many states for serving". Google's message named the cause: number limits and long array limits.

That schema was generated from my validation code, so it carried every rule: shares from 0 to 1, requests up to 1 billion, at most 20 workloads. It was valid, but too complex for Gemini to enforce while writing its answer.

**What worked.** We removed those limits from Gemini's copy only. My own code still checks every reply against the full rules, so bad values are still rejected. All six descriptions then worked, in 1.9 to 3.5 seconds.

**What I learned.** A test with a fake reply proves my code handles that reply. It says nothing about whether the real service accepts my request. Next time I would make one real call with the real schema before building anything on top of it.

## 2. A decision I reversed

**The share of chat requests a small model can handle: from 40% to 60%.**

The routing estimate needs a number for each task type: what share of requests is easy enough for a small model? Claude Code proposed 70% for classification, 50% for summaries, 40% for chat, 30% for document Q&A, 20% for code and 10% for agents. I had agreed to them.

On 16 Dec I asked which decisions had been made for me that should have been mine. These percentages were first on the list. I asked why they made sense, and the honest answer was that they were "reasoned guesses, not measured data". I would have had to defend numbers with nothing behind them, so I asked for benchmarks.

The RouteLLM paper changed my mind about chat. On one chat benchmark, its best router reached the halfway point between the weak and the strong model while sending only 13.4% of requests to GPT-4. Our 40% was too cautious, so I moved it to 60%. That is still well below what the paper suggests, because it tested one pair of older models and my users' traffic will be different.

The other numbers stayed. The research supported their order, and I had no strong reason to change them. Document Q&A still has no direct source, and MODEL_TIERS.md says so.

In the app, the percentage is a slider, labelled as an assumption, with a link to the reasoning. If I can't prove a number, the visitor should be able to see it and change it.

## 3. How the intake prompt evolved

**The input that broke it** is the brief's own example:

> Support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.

**Early version.** The prompt said the repeated share of the input should be 0.7 for a "long system prompt", and to "mark it inferred unless the user gives a number". The numbers came back fine. The problem was easy to miss: 0.7 is a guess, because the user never gave a number, but it appeared in the form without its "AI guess" tag. The brief asks for guessed values to be marked, and this one drives the caching savings.

I first spotted this on 18 Dec and wrote it down to come back to. On 21 Dec we measured it: the tag was missing in **8 of 8** real calls. The model name, also a guess here, was unmarked in 2 of 8.

**Attempt 1: a stronger prompt.** We rewrote the rule to say "always list prefixShare unless the text itself contains a number for it", with this exact phrase as an example. It worked in only **3 of 5** calls. Three more hit Gemini's rate limit.

**Attempt 2: check it in code.** We went back to the original prompt and added a small check after the reply. If the description has no percentage, the repeated share is marked as a guess. If it doesn't name the exact model, the model is marked. Quality works the same way. The next **4 of 4** calls were fully marked, and a unit test now covers it.

The check can mark too much, for example when someone writes a percentage in words it doesn't know. An extra "AI guess" tag costs a glance. A missing one hides a guess inside someone's savings figure.

**What I learned.** A prompt is a request, not a guarantee. If something must always be true, code should enforce it. The full prompt and other failures are in PROMPTS.md.

## 4. How I used AI coding tools

**Which one:** Claude Code, for nearly all of this project.

**For what:** It wrote most of the code, tests and first drafts of the documents, including this one. I worked in phases. For each one I had it write a plan, settled the open decisions, had it build, and for the larger phases asked for a separate review that reported problems before changing anything. Those reviews found real bugs. One was a report sentence claiming the visitor's model met their quality need when it didn't.

**What I decided:** the audience, the name, the order of the savings, raising the chat percentage, and how the email form behaves. For example, I asked for people to be able to type their exact spend instead of only picking a range, and I set the daily email cap at 50 when it suggested 90.

**What I didn't trust it with:**
- **The Gemini key.** I added it myself, on my computer and on the live site, and never pasted it into the chat. I did let it set up the database and email keys through their official connectors.
- **The savings maths.** The app's AI never calculates anything. That is plain, tested code.
- **Unsourced claims.** I told it to use the brief and to mark its own ideas as suggestions.

**When it was wrong and I caught it.** On the first day I was asking what the brief required, and the answers sounded sure of themselves. I noticed it wasn't opening the PDF, and told it so: "I don't want any hallucinating answers." When it went back and checked, most answers held up, but several things it had presented alongside the requirements were its own ideas, such as the exact order of savings and a narrow audience of solo founders. After that, every plan had to quote the brief and label suggestions.

A second case came from checking sources. It had quoted a blog's scores for two coding models, about 23% and 37%. The paper itself says 25.74% and 43.64%, so the blog's numbers were replaced.

## 5. Self-rating

- **Discipline: 6/10.** I planned each phase in writing before building it and committed on five different days, even though this was a side project that I fitted around learning backend work, and I took 20 Dec off.
- **Code quality: 7/10.** The savings maths is kept apart from the pages and the AI and is covered by 141 tests, including each way a service can fail; the gap was that the AI box's early tests used fake replies, which hid a bug until I tried a real key, so a real call is the first thing I would check next time.
- **Design sense: 7/10.** The report leads with one clear number, says so plainly when there is little to save, and both pages score 100 on mobile Lighthouse; the link preview image is simple and is the part I would improve first.
- **Problem-solving: 7/10.** I measured the missing "AI guess" tag before and after each fix instead of assuming the new prompt worked, and moved the rule into code when the prompt alone wasn't enough, though I could have fixed it sooner after first spotting it on 18 Dec.
- **Product thinking: 6/10.** Showing full results before asking for an email, and saying so when there is little to save, puts the visitor first, and I talked to three people I know, but none of them pays per token for an API, so the audience I built for is still untested.
