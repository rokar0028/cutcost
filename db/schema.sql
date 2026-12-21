-- Run once on the Neon project `cutcost`. No personal data: leads get their own table in Phase 6.
create table if not exists reports (
  id                text primary key,            -- 12-char random base64url
  created_at        timestamptz not null default now(),
  input             jsonb not null,              -- WorkloadLine[]: models, volumes, shares only
  result            jsonb not null,              -- Report as calculated, so old links keep their numbers
  prices_checked_at date not null                -- lib/pricing.ts checkedAt
);

-- Rate-limit and daily-cap counters (Phase 5). No raw IPs: `key` holds an HMAC of the IP or a fixed name.
create table if not exists rate_counters (
  key          text not null,               -- 'intake:<ip-hmac>', 'calc:<ip-hmac>', 'llm:day'
  window_start timestamptz not null,        -- start of the UTC hour (per-IP) or UTC day (cap)
  count        integer not null default 0,
  primary key (key, window_start)
);

-- Leads (Phase 6). The only table with personal data; the public report page never reads it.
-- Kept 12 months (purgeExpired() in lib/db.ts runs on lead saves and ~2% of reports) or until the person asks for deletion.
create table if not exists leads (
  id          text primary key,             -- random; also the Resend idempotency key
  report_id   text not null references reports(id),
  created_at  timestamptz not null default now(),
  kind        text not null,                -- 'report' | 'price_alert'
  email       text not null,
  company     text,
  role        text,                         -- founder | engineer | eng_lead | other
  role_other  text,                         -- typed text, only when role = 'other'
  spend_band  text,                         -- lt_1k | 1k_10k | 10k_50k | gt_50k | not_sure
  spend_usd   integer,                      -- only when an exact amount was typed
  wants_call  boolean not null default false,
  emailed     boolean not null default false
);
