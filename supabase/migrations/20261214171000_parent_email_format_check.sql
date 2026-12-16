-- The first apply of the email-format check was escaped badly.
-- Replace it with a pattern that rejects spaces and missing domains.
-- Test project only.

alter table public.parent_email_reach
  drop constraint if exists parent_email_reach_email_format_check;

alter table public.parent_email_reach
  add constraint parent_email_reach_email_format_check
  check (email::text ~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$');

alter table public.parent_email_sends
  drop constraint if exists parent_email_sends_email_format_check;

alter table public.parent_email_sends
  add constraint parent_email_sends_email_format_check
  check (email::text ~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$');
