# UNIT_ECONOMICS.md — CutCost for Meterline

Meterline is fictional, so **every input here is my assumption** unless it has a link. The maths is what to check.

## What a customer is worth

CutCost tells people to fix their own setup first, so Meterline only sells discounted capacity on **what is left**.

| Step | Value |
|---|---|
| Customer's list-price bill today | $10,000/month |
| Left after cheaper models, batch and caching (−40%) | $6,000/month |
| Paid to Meterline at 20% off | $4,800/month = **$57,600/year** |
| Gross margin | 15% = $720/month |
| Average life: a 12-month commitment, half renew once | 18 months |
| **Lifetime gross profit** | 18 × $720 = **$12,960** |

The 15% margin is the weakest number here. To sell at 20% off and keep 15%, Meterline must buy at 68% of list, a 32% supplier discount. At a 5% margin, lifetime profit drops to $4,320 and this funnel loses money.

## Cost per customer, by channel (per month)

My time costs $50/hour. A sales call costs $180 (3 hours at $60, with preparation and follow-up). At 15% of calls closing, that is $1,200 of sales cost per customer, included below.

| Channel (from GTM.md) | Time | Reports | Reports → call | Customers | CAC |
|---|---|---|---|---|---|
| Launches (once) | $800 | 50 | 1% | 0.075 | $11,867 |
| Community answers | $1,000 | 60 | 2% | 0.18 | $6,756 |
| Personal audits | $2,000 | 40 | 10% | 0.60 | $4,533 |
| Shared reports | $0 | 40 | 2% | 0.12 | $1,200 |
| Gateway benchmark | $500 | 60 | 5% | 0.45 | $2,311 |

Launches are the worst way to buy customers. They are worth doing once, for feedback and links.

## Conversion rates needed

The four recurring channels give 200 reports, 9 calls (4.5%) and 1.35 customers a month.

- Cost: $3,500 time + $1,100 fixed (price upkeep, hosting) + 9 × $180 calls = **$6,220**
- Full CAC: $6,220 ÷ 1.35 = **$4,607**
- Lifetime profit ÷ CAC = **2.8**, paid back in 6.4 months

**Break-even**, changing one rate at a time:

- Report → call: **1.3%** (2.6 calls a month), with 15% of calls closing
- Call → customer: **5.3%**, with 9 calls a month

Published B2B SaaS figures put demo-to-customer at [15–30%](https://www.saashero.net/content/2026-b2b-saas-conversion-benchmarks/). That is an agency blog, so I use the bottom of its range.

## What must be true for $1M ARR in 18 months

- $1,000,000 ÷ $57,600 = **18 active customers**.
- If the first 3 months sign nobody and half of customers leave after a year, that needs about **1.3 new customers a month**.
- At 15% closing, that is **8.6 calls a month**, or about **190 reports a month** at 4.5%.

The plan above gives 200, so there is almost no slack. If only 1.5% of reports lead to a call, it takes about 570.

So three things must hold: audits and the benchmark keep bringing in teams that spend $10,000 or more, calls close at 15%, and Meterline gets its 32% supplier discount.

**The catch:** $1M ARR at a 15% margin is only $150,000 of gross profit a year, about one or two salaries. I would judge this tool on gross profit, not ARR.
