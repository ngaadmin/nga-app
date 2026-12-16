-- Parent-only beta visit tracker. COPPA: a row is the parent account.
-- It never stores a child id, username, or activity.
-- Service role only. No client policies. Apply on the test project only.

create table if not exists public.beta_tester_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  first_opened_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  survey_reminder_sent_at timestamptz,
  not_started_reminder_sent_at timestamptz,
  source text,
  constraint beta_tester_access_email_key unique (email),
  constraint beta_tester_access_email_check check (
    char_length(email) <= 254
    and email = lower(email)
    and email ~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
  ),
  constraint beta_tester_access_source_check check (
    source is null
    or source in ('parent_sign_in', 'child_app_open')
  )
);

comment on table public.beta_tester_access is
  'One row per beta parent. Email is the parent address. No child id, username, or activity. Service role only.';

comment on column public.beta_tester_access.user_id is
  'auth.users id of the parent account. Never a learner id.';

comment on column public.beta_tester_access.email is
  'Parent email, stored lower-case.';

create index if not exists beta_tester_access_quiet_idx
  on public.beta_tester_access (last_seen_at)
  where survey_reminder_sent_at is null;

alter table public.beta_tester_access enable row level security;

revoke all on table public.beta_tester_access from public, anon, authenticated;
grant select, insert, update, delete on table public.beta_tester_access to service_role;
