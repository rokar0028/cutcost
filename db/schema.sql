-- Run once on the Neon project `cutcost`. No personal data: leads get their own table in Phase 6.
create table if not exists reports (
  id                text primary key,            -- 12-char random base64url
  created_at        timestamptz not null default now(),
  input             jsonb not null,              -- WorkloadLine[]: models, volumes, shares only
  result            jsonb not null,              -- Report as calculated, so old links keep their numbers
  prices_checked_at date not null                -- lib/pricing.ts checkedAt
);
