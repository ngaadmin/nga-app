-- Lock down the remaining database functions that logged-out callers could
-- run (follow-up to the 11 Dec 2026 security work).
-- APPLIED ON TEST ONLY (nga-test). Production only with Cath's separate yes.
--
-- 1. public.is_account_declined(uuid): used by the row-level security rules on
--    learner_progress, launchpad_learner_ventures and launchpad_learner_answers.
--    Logged-in users keep EXECUTE so those rules still work; logged-out callers
--    lose it. The function was created outside the migrations, so its current
--    definition is recorded here unchanged.
-- 2. launchpad_jsonb_id_list, launchpad_jsonb_text, launchpad_jsonb_whole_in:
--    used by CHECK constraints on launchpad_learner_answers. Logged-in users
--    keep EXECUTE so learner saves still pass the checks; logged-out callers
--    lose it.
-- 3. Eight trigger functions: nobody calls them directly, and triggers keep
--    firing because EXECUTE is checked when the trigger is created, not each
--    time it fires. Remove direct EXECUTE from PUBLIC, anon and authenticated.
--
-- service_role keeps EXECUTE on every function.
-- load_teacher_class_page and the citext extension functions are not touched.
--
-- Idempotent: safe to run more than once, and a missing function is skipped.

CREATE OR REPLACE FUNCTION public.is_account_declined(uid uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE profiles.id = uid
      AND uid = auth.uid()
      AND profiles.account_status = 'declined'
  );
$function$;

DO $$
DECLARE
  fn text;
BEGIN
  -- Keep for logged-in users, remove for logged-out callers.
  FOREACH fn IN ARRAY ARRAY[
    'public.is_account_declined(uuid)',
    'public.launchpad_jsonb_id_list(jsonb, integer, integer)',
    'public.launchpad_jsonb_text(jsonb, integer)',
    'public.launchpad_jsonb_whole_in(jsonb, numeric, numeric)'
  ]
  LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn);
    END IF;
  END LOOP;

  -- Trigger functions: no direct callers at all.
  FOREACH fn IN ARRAY ARRAY[
    'public.set_profiles_updated_at()',
    'public.set_learner_progress_updated_at()',
    'public.set_launchpad_learner_updated_at()',
    'public.parent_tab_pins_touch_updated_at()',
    'public.protect_profile_columns()',
    'public.validate_parent_child_roles()',
    'public.enforce_learner_signup_rules()',
    'public.reject_reserved_guest_username()'
  ]
  LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn);
    END IF;
  END LOOP;
END
$$;
