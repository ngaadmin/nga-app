-- Parent email verification and bounce tracking.
-- Server only. The stored address is not shown in the app.
-- One row is either a linked parent or a child who is still inviting a parent.
-- Apply on the test project only. Do not apply to production from this branch.

create extension if not exists citext;

create table public.parent_email_reach (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid unique references public.profiles (id) on delete cascade,
  child_id uuid unique references public.profiles (id) on delete cascade,
  email citext not null,
  status text not null default 'unverified',
  token_hash text,
  token_expires_at timestamptz,
  last_sent_at timestamptz,
  verified_at timestamptz,
  bounced_at timestamptz,
  attempt_count smallint not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now(),
  constraint parent_email_reach_status_check
    check (status in ('unverified', 'verified', 'bounced')),
  constraint parent_email_reach_email_format_check
    check (email::text ~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  constraint parent_email_reach_attempts_check
    check (attempt_count between 0 and 5),
  constraint parent_email_reach_owner_check
    check (num_nonnulls(parent_id, child_id) = 1),
  constraint parent_email_reach_token_hash_key unique (token_hash)
);

comment on table public.parent_email_reach is
  'Whether a parent email is unverified, verified, or bounced. Server actions only. The address is not shown to the learner.';

comment on column public.parent_email_reach.token_hash is
  'SHA-256 of a verify link. The raw token is never stored. Invite links use consent_requests instead.';

comment on column public.parent_email_reach.attempt_count is
  'Wrong parent-password tries, or email submits when no parent exists yet. Five tries lock changes for five minutes.';

create table public.parent_email_sends (
  id uuid primary key default gen_random_uuid(),
  reach_id uuid not null references public.parent_email_reach (id) on delete cascade,
  email citext not null,
  resend_email_id text,
  sent_at timestamptz not null default now(),
  constraint parent_email_sends_email_format_check
    check (email::text ~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')
);

comment on table public.parent_email_sends is
  'Resend ids for parent emails, so a bounce webhook can find the row. Server only.';

create unique index parent_email_sends_resend_email_id_uidx
  on public.parent_email_sends (resend_email_id)
  where resend_email_id is not null;

create index parent_email_sends_reach_id_idx
  on public.parent_email_sends (reach_id);

alter table public.parent_email_reach enable row level security;
alter table public.parent_email_sends enable row level security;

revoke all on public.parent_email_reach from public, anon, authenticated;
revoke all on public.parent_email_sends from public, anon, authenticated;
grant select, insert, update, delete on public.parent_email_reach to service_role;
grant select, insert, update, delete on public.parent_email_sends to service_role;
