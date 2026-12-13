-- Function hardening from the 4 Dec 2026 stack health check and the 10 Dec
-- 2026 security review. NOT APPLIED. Apply on the test project first, then
-- production, only with Cath's yes.
--
-- 1. public.handle_new_user() is a SECURITY DEFINER trigger function. Nothing
--    calls it through the API, yet anon and authenticated could run it over
--    REST (/rest/v1/rpc/handle_new_user). Remove that. The trigger on
--    auth.users keeps working: Postgres checks EXECUTE when the trigger is
--    created, not each time it fires.
-- 2. Five trigger functions had no fixed search_path (the "mutable search_path"
--    warning). Pin it to public, pg_temp. Their bodies only use public.*
--    tables, auth.* functions and built-ins, so behavior does not change.
--
-- Idempotent: safe to run more than once, and safe if a function is missing.

DO $$
BEGIN
  IF to_regprocedure('public.handle_new_user()') IS NOT NULL THEN
    -- PUBLIC is revoked too, because anon and authenticated inherit from it.
    REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
  END IF;
END
$$;

DO $$
DECLARE
  fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.set_profiles_updated_at()',
    'public.protect_profile_columns()',
    'public.validate_parent_child_roles()',
    'public.set_learner_progress_updated_at()',
    'public.enforce_learner_signup_rules()'
  ]
  LOOP
    IF to_regprocedure(fn) IS NOT NULL THEN
      EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', fn);
    END IF;
  END LOOP;
END
$$;
