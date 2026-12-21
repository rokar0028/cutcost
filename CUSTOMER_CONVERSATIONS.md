# Customer conversations

Three conversations with people I know who pay for AI tools. I should be upfront about what they are: from what I learned, all three pay flat monthly subscriptions and not per-token API bills, so none of them is clearly the buyer CutCost is built for. I kept the notes anyway, because it shows who the tool does not fit. Initials only, because the repo is public. I did not record exact words, so there are no direct quotes below; the notes are my summary of what each person told me, and the brief asks for quotes, so this is a gap.

## 1. R., my older brother

R. pays $20 a month for a Claude subscription for his own personal use. Separately, his company gives him $400 a month to spend on AI for company use. That makes two budgets with different owners: the $20 is his own, and the $400 is the company's.

**What I took from it (my reading, not his words).** A fixed $400 allowance changes the question. A team with a fixed allowance may ask "how much more work fits in $400" before it asks "how do I cut the bill". CutCost's headline, "you could save $X a year", assumes the bill grows with usage. For a capped budget the same result may land better as "the same work for less, so your budget goes further". One conversation is not enough to change the report wording, but this is the first thing I would test with more people. Of the three conversations, this is the one closest to CutCost's audience, because a company budget is where a switch of model or a batch discount would be someone's job.

## 2. A., a friend building a 3D modelling app

A. has a business doing 3D modelling and is building his own app for it. He spends about $70 a month across several subscriptions, not one tool.

**What I took from it (my reading, not his words).** Spending spread over several subscriptions is hard to compare, because each one bills a flat price and hides what any single task costs. CutCost asks for requests per month and tokens per request, which a flat subscription does not report, so I expect this would be hard to fill in from a subscription alone. If his app starts calling an LLM API, those numbers will exist from his provider's dashboard, and that is the point where a tool like this becomes useful to him. At $70 a month in total, the savings would be small in dollars, and the report would likely say his setup is already lean, which is the honest answer the app is designed to give.

## 3. K., a college friend

My friend K. pays $20 a month for a ChatGPT plan. He uses it for normal college projects.

**What I took from it (my reading, not his words).** A flat $20 plan has no per-token price, no model to swap and nothing to batch or cache, so every lever in the CutCost engine would be zero for him. The honest result for him would be "your setup is already lean", which the app does say. This conversation is useful as a negative result: it tells me CutCost is not for individuals on consumer plans, and that supports the decision to aim at teams building products on APIs, where cost grows with the number of users. It also shows a gap in what the app does today. Someone like him who lands on CutCost would get a form full of fields he cannot fill in, and then a report that says there is nothing to save. A short line on the home page saying who the tool is for would send him away sooner and save his time. If I kept working on this, the question I would ask him is whether he would ever move a project from the chat plan to an API, and what would make him do it. For a student the answer is probably a project that other people use, and that is the day cost per request starts to matter.

## What the three have in common

All three pay by subscription, not per token. The people CutCost is for, teams whose bill grows with their users, are not in this set. Finding three of them is the first thing I would do after submission, and the first question I would ask is which model each of their jobs runs on and why.
