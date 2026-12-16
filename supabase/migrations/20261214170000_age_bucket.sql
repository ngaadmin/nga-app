-- One age bucket for every access rule. Set at sign-up from the
-- conservative age. The birth year is not stored. The learning track is not used.
-- under_13 | teen_13_17 | adult_18_plus. Null on older rows fails closed at Level 4.
-- Apply on the test project only. Do not apply to production from this branch.

alter table public.profiles
  add column if not exists age_bucket text;

alter table public.profiles
  drop constraint if exists profiles_age_bucket_check;

alter table public.profiles
  add constraint profiles_age_bucket_check
  check (
    age_bucket is null
    or age_bucket in ('under_13', 'teen_13_17', 'adult_18_plus')
  );

comment on column public.profiles.age_bucket is
  'under_13, teen_13_17, or adult_18_plus. From the sign-up age check. Null when that check never ran. Birth year is not stored.';

grant select (age_bucket) on table public.profiles to authenticated;

-- age_band already exists on the live databases. It was never added by a
-- migration in git, and the trigger below reads it. This is a no-op where
-- the column is already there.
alter table public.profiles
  add column if not exists age_band text;

comment on column public.profiles.age_band is
  'Age band from learner self sign-up: under_16, 16_to_17 or 18_plus. Worked out on the server from the birth year, which is then discarded. Birth year is never stored. Null when no banded age check ran; the app applies under-18 rules to null.';

create table if not exists public.age_bucket_changes (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.profiles (id) on delete cascade,
  from_bucket text not null,
  to_bucket text not null,
  changed_by uuid not null references public.profiles (id),
  changed_at timestamptz not null default now(),
  constraint age_bucket_changes_from_check
    check (from_bucket in ('under_13', 'teen_13_17', 'adult_18_plus')),
  constraint age_bucket_changes_to_check
    check (to_bucket in ('under_13', 'teen_13_17', 'adult_18_plus'))
);

comment on table public.age_bucket_changes is
  'Who moved a learner between age buckets, and when. Server only.';

create index if not exists age_bucket_changes_child_id_idx
  on public.age_bucket_changes (child_id);

alter table public.age_bucket_changes enable row level security;
revoke all on public.age_bucket_changes from public, anon, authenticated;
grant select, insert, update, delete on public.age_bucket_changes to service_role;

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
     or new.age_bucket is distinct from old.age_bucket
     or new.age_checked_at is distinct from old.age_checked_at
     or new.parent_pin_hash is distinct from old.parent_pin_hash
     or new.parent_pin_reset_hash is distinct from old.parent_pin_reset_hash
     or new.parent_pin_reset_expires_at is distinct from old.parent_pin_reset_expires_at
     or new.inactivity_warning_sent_at is distinct from old.inactivity_warning_sent_at
     or new.curriculum_cohort is distinct from old.curriculum_cohort
     or new.age_band is distinct from old.age_band
  then
    raise exception 'Cannot change protected profile fields from the client';
  end if;

  return new;
end;
$$;

notify pgrst, 'reload schema';
