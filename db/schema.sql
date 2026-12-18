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
