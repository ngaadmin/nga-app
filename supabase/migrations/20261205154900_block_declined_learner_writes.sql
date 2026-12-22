-- Now being added to draft PR #108. The nga-test lines below are the earlier apply note, not this commit.
-- Applied to nga-test (gullnudronyguhkwppta) only, 5 Dec 2026, about 3:49pm Australia/Brisbane,
-- on Cath's direct voice go. Not applied to prod. Not pushed to GitHub.
-- Ready to add to PR #108 later. SELECT policies are intentionally unchanged.
--
-- Block INSERT and UPDATE on Launchpad learner tables and learner_progress
-- when the row owner is declined. Pending-consent writes stay blocked.
-- SELECT policies are not changed. Service-role writes bypass RLS.
-- Applied to nga-test only on Cath's 3:49pm 5 Dec 2026 voice go. Not applied to prod.

BEGIN;

CREATE OR REPLACE FUNCTION public.is_account_declined(uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE profiles.id = uid
      AND uid = auth.uid()
      AND profiles.account_status = 'declined'
  );
$$;

COMMENT ON FUNCTION public.is_account_declined(uid uuid) IS
  'True when uid is the caller (auth.uid()) and profiles.account_status is declined. Used by learner write policies. Returns false for other uids so one session cannot probe another account.';

REVOKE ALL ON FUNCTION public.is_account_declined(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_account_declined(uuid) TO authenticated;

-- launchpad_learner_ventures

DROP POLICY IF EXISTS launchpad_learner_ventures_insert_own ON public.launchpad_learner_ventures;
CREATE POLICY launchpad_learner_ventures_insert_own
  ON public.launchpad_learner_ventures
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND NOT public.is_account_declined((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_ventures.user_id
        AND profiles.account_status = 'active'
    )
  );

DROP POLICY IF EXISTS launchpad_learner_ventures_update_own ON public.launchpad_learner_ventures;
CREATE POLICY launchpad_learner_ventures_update_own
  ON public.launchpad_learner_ventures
  FOR UPDATE
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND NOT public.is_account_declined((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_ventures.user_id
        AND profiles.account_status = 'active'
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND NOT public.is_account_declined((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_ventures.user_id
        AND profiles.account_status = 'active'
    )
  );

-- launchpad_learner_answers

DROP POLICY IF EXISTS launchpad_learner_answers_insert_own ON public.launchpad_learner_answers;
CREATE POLICY launchpad_learner_answers_insert_own
  ON public.launchpad_learner_answers
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND NOT public.is_account_declined((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_answers.user_id
        AND profiles.account_status = 'active'
    )
  );

DROP POLICY IF EXISTS launchpad_learner_answers_update_own ON public.launchpad_learner_answers;
CREATE POLICY launchpad_learner_answers_update_own
  ON public.launchpad_learner_answers
  FOR UPDATE
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND NOT public.is_account_declined((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_answers.user_id
        AND profiles.account_status = 'active'
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND NOT public.is_account_declined((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_answers.user_id
        AND profiles.account_status = 'active'
    )
  );

-- learner_progress (same declined-row gap; PR #108 Launchpad saves use this table)

DROP POLICY IF EXISTS learner_progress_insert_own ON public.learner_progress;
CREATE POLICY learner_progress_insert_own
  ON public.learner_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND NOT public.is_account_declined((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = learner_progress.user_id
        AND profiles.account_status = 'active'
    )
  );

DROP POLICY IF EXISTS learner_progress_update_own ON public.learner_progress;
CREATE POLICY learner_progress_update_own
  ON public.learner_progress
  FOR UPDATE
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND NOT public.is_account_declined((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = learner_progress.user_id
        AND profiles.account_status = 'active'
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND NOT public.is_account_declined((SELECT auth.uid()))
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = learner_progress.user_id
        AND profiles.account_status = 'active'
    )
  );

COMMIT;
