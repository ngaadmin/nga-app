-- Read only. Do not UPDATE or INSERT from this file.
-- Parent-only audiences for the daily beta reminders.
-- beta_survey_responses.user_id is the parent or teacher auth id
-- (20261210120000_beta_feedback.sql). It is never a learner id.

-- ---------------------------------------------------------------------------
-- (a) Email 4. Quiet beta parents who have not had the survey reminder
-- and have not submitted the wrap-up survey.
-- Sends stop at the end of Friday 8 January 2027, Australia/Sydney (AEDT, UTC+11).
-- ---------------------------------------------------------------------------
select
  access.user_id,
  access.email,
  access.first_opened_at,
  access.last_seen_at
from public.beta_tester_access as access
where access.last_seen_at <= now() - interval '3 days'
  and access.survey_reminder_sent_at is null
  and now() < timestamptz '2027-01-09 00:00:00+11'
  and not exists (
    select 1
    from public.beta_survey_responses as survey
    where survey.user_id = access.user_id
  )
order by access.last_seen_at;

-- ---------------------------------------------------------------------------
-- (b) Not started v2. Signup emails from 20 Dec 2026 14:00 UTC that are
-- at least 5 days old, with no visit row and no auth account.
-- not_started_reminder_sent_at lives on beta_tester_access. This audience
-- has no visit row, so that stamp has never been set for them. The absence
-- of the row is the "not already reminded" check. Recording a send must not
-- insert a visit row, or the address would leave this audience for the wrong reason.
-- ---------------------------------------------------------------------------
select
  signup.email,
  signup.submitted_at,
  signup.source
from public.beta_signups as signup
where signup.submitted_at >= timestamptz '2026-12-20 14:00:00+00'
  and signup.submitted_at <= now() - interval '5 days'
  and not exists (
    select 1
    from public.beta_tester_access as access
    where access.email = lower(signup.email)
  )
  and not exists (
    select 1
    from auth.users as users
    where lower(users.email) = lower(signup.email)
  )
order by signup.submitted_at;
