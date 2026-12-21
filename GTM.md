# GTM.md — CutCost

Numbers marked *(target)* are my goals, not results. Links found by web search, 21 Dec 2026.

## Target user

The **founding engineer or technical co-founder at a seed-stage company (3–20 people) that sells an AI tool to creators**: captions, scripts, titles, video summaries. They chose the model, they own the API bill, and they can change both without a meeting. Their API spend is $2,000–$50,000 a month.

Not the target: hobby projects (too small for Meterline) and companies with a procurement team (too slow for a self-serve tool).

## The moment they need this

The API invoice jumped after a launch or a viral week, and a co-founder or investor asked about gross margin. They have an hour to find an answer, not a week to run evals. They would search for:

- "reduce OpenAI API costs"
- "cheaper model than [the model they use]"
- "is prompt caching worth it"
- "LLM cost per user too high"

## Where they spend time

- **Indie Hackers.** Founders already post about this exact problem, for example ["OpenAI is going public but my API bills are going crazy"](https://www.indiehackers.com/post/openai-is-going-public-but-my-api-bills-are-going-crazy-here-is-how-i-cut-my-ai-costs-by-60-a036620b84) and ["We were burning $400/mo on 5 different AI API bills"](https://www.indiehackers.com/post/we-were-burning-400-mo-on-5-different-ai-api-bills-so-we-built-a-single-router-to-slash-costs-by-70-57c340190e).
- **Reddit:** r/LLMDevs, for people building products on LLMs.
- **Discord:** Latent Space, for engineers running AI in production.
- **Forum:** the OpenAI Developer Community, in API and billing threads.
- **Newsletters:** TLDR AI and Latent Space.
- **X:** a private list I build by hand of founders whose product is a caption, script or clipping tool.

## First 100 users in 30 days, no paid budget

A "user" is someone who runs a report on their own workload.

| Days | What I do | Users *(target)* |
|---|---|---|
| 1–10 | **20 personal audits.** Pick creator tools with public pricing, estimate their workload, and send the founder their report link with one line: "I guessed your volumes. What did I get wrong?" Being corrected is the start of a conversation. | 20 |
| 5–20 | **Answer existing cost threads** in the communities above. Do the maths in the reply, then link the report. Never post only a link. | 20 |
| 14 | **Show HN**, then **Product Hunt** two days later. [Show HN](https://news.ycombinator.com/showhn.html) rejects landing pages but welcomes things people can try, and CutCost needs no login. | 50 |
| 1–30 | **Shared reports.** Each link previews its savings figure and ends with "Check your own savings". | 10 |

If the audits get no replies by day 10, the target user is wrong. I would change that before launching, not after.

## The channel only Meterline could use

Meterline's gateway sees which requests small models handle well in production. It could publish a monthly **"what creator tools really route" benchmark**: for example, the share of caption requests a small model served without a retry. It would use totals only, with customers' permission. Each chart would open CutCost with that workload filled in.

A calculator can copy our price list. It can't copy routing data. This also replaces our weakest assumption, the routing percentages, with real ones.

## Good week-1 numbers *(targets)*

- 40 reports on real workloads
- 8 reports showing over $1,000 a month in savings
- 3 emails left on those 8
- 1 call requested
- 4 reports opened by someone other than their creator

The call matters most. Forty reports and no call means the tool is interesting but not useful to Meterline.
