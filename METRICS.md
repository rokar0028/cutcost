# METRICS.md — CutCost

Thresholds are my starting targets, based on UNIT_ECONOMICS.md. There is no real traffic yet.

## North Star: qualified calls requested per week

A **qualified call** is someone who runs a report, sees over $1,000 a month in savings, leaves an email and ticks "I'd like a call with Meterline".

It only moves when the tool does both of its jobs: it found real savings for the visitor, and it found a lead for Meterline. Total reports would reward curious visitors with no bill. Daily active users would be meaningless, because people check their LLM bill a few times a year.

## Three input metrics

| Metric | What moves it | Target |
|---|---|---|
| **Reports on real workloads per week** (not test runs or empty forms) | Distribution, and how easy the form is | 50 |
| **Share of reports over $1,000/month in savings** | Reaching the right teams | 20% |
| **Share of those that leave an email** | Trust in the numbers, and the offer | 30% |

If the first falls, fix channels or the form. If the second falls, we are attracting hobby projects. If the third falls, people don't believe the report.

## What I'd instrument first

Reports and leads are already in Postgres, so the North Star needs no new tool:

```sql
select date_trunc('week', r.created_at)::date as week,
  count(distinct r.id) as reports,
  count(distinct r.id) filter (where (r.result->>'currentMonthly')::numeric
    - (r.result->>'optimisedMonthly')::numeric > 1000) as qualified_reports,
  count(distinct l.report_id) filter (where l.kind = 'report') as reports_with_email,
  count(distinct l.email) filter (where l.wants_call) as calls_requested
from reports r left join leads l on l.report_id = r.id
group by 1 order by 1;
```

Two things are missing, and I'd add them in this order:

1. **A source tag on each report** (audit, community, launch, shared link). Without it, I can't tell which channel to stop.
2. **Visits to shared reports**, and how many lead to a new report. That shows whether sharing brings in anyone.

## What would make me change direction

- **Fewer than 3 qualified calls after 200 real reports.** That is the 1.3% break-even in UNIT_ECONOMICS.md. I'd stop promoting the tool and interview people who saw big savings but left.
- **Under 10% of reports over $1,000/month after 200 reports.** The audience is wrong. I'd move from creator tools to teams with larger bills.
- **Calls happen, but fewer than 1 in 20 closes after 40 calls.** The tool works, and Meterline's offer is the problem.
