-- Beta testers on the production database are flagged, then removed at launch.
-- Default false. A signed-in user cannot change their own flag.
-- Also restores age_band protection dropped by 20261214170000 and keeps
-- age_bucket protected. Apply on the test project only.

alter table public.profiles
  add column if not exists beta_tester boolean not null default false;

comment on column public.profiles.beta_tester is
  'True for accounts created through the beta entry (/beta/start or /onboarding/save). False for everyone else. Clean up at launch.';

grant select (beta_tester) on table public.profiles to authenticated;

create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or (auth.jwt() ->> 'role') = 'service_role' then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.account_role is distinct from old.account_role
     or new.account_status is distinct from old.account_status
     or new.consent_approved_at is distinct from old.consent_approved_at
     or new.created_at is distinct from old.created_at
     or new.is_teacher is distinct from old.is_teacher
     or new.seat_cap is distinct from old.seat_cap
     or new.class_password is distinct from old.class_password
     or new.class_password_enc is distinct from old.class_password_enc
     or new.class_cohort is distinct from old.class_cohort
     or new.teacher_id is distinct from old.teacher_id
     or new.parent_approval_required is distinct from old.parent_approval_required
     or new.age_checked_at is distinct from old.age_checked_at
     or new.parent_pin_hash is distinct from old.parent_pin_hash
     or new.parent_pin_reset_hash is distinct from old.parent_pin_reset_hash
     or new.parent_pin_reset_expires_at is distinct from old.parent_pin_reset_expires_at
     or new.inactivity_warning_sent_at is distinct from old.inactivity_warning_sent_at
     or new.curriculum_cohort is distinct from old.curriculum_cohort
     or new.age_band is distinct from old.age_band
     or new.age_bucket is distinct from old.age_bucket
     or new.beta_tester is distinct from old.beta_tester
  then
    raise exception 'Cannot change protected profile fields from the client';
  end if;

  return new;
end;
$$;
