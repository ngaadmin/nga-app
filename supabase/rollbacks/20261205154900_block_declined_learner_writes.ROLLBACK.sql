-- Now being added to draft PR #108. Not applied by this commit.
-- Rollback for 20261205154900_block_declined_learner_writes.sql
-- Restores the pre-apply INSERT/UPDATE policies on nga-test (gullnudronyguhkwppta)
-- from /workspace/rls-lookup-5dec/policies-before.json / the repo migrations.
-- SELECT policies are not touched. Drops public.is_account_declined(uuid).
-- Do not run against prod. Not applied automatically.

BEGIN;

DROP POLICY IF EXISTS launchpad_learner_ventures_insert_own ON public.launchpad_learner_ventures;
CREATE POLICY launchpad_learner_ventures_insert_own
  ON public.launchpad_learner_ventures
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_ventures.user_id
        AND profiles.account_status <> 'pending_consent'
    )
  );

DROP POLICY IF EXISTS launchpad_learner_ventures_update_own ON public.launchpad_learner_ventures;
CREATE POLICY launchpad_learner_ventures_update_own
  ON public.launchpad_learner_ventures
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_ventures.user_id
        AND profiles.account_status <> 'pending_consent'
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_ventures.user_id
        AND profiles.account_status <> 'pending_consent'
    )
  );

DROP POLICY IF EXISTS launchpad_learner_answers_insert_own ON public.launchpad_learner_answers;
CREATE POLICY launchpad_learner_answers_insert_own
  ON public.launchpad_learner_answers
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_answers.user_id
        AND profiles.account_status <> 'pending_consent'
    )
  );

DROP POLICY IF EXISTS launchpad_learner_answers_update_own ON public.launchpad_learner_answers;
CREATE POLICY launchpad_learner_answers_update_own
  ON public.launchpad_learner_answers
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_answers.user_id
        AND profiles.account_status <> 'pending_consent'
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = launchpad_learner_answers.user_id
        AND profiles.account_status <> 'pending_consent'
    )
  );

DROP POLICY IF EXISTS learner_progress_insert_own ON public.learner_progress;
CREATE POLICY learner_progress_insert_own
  ON public.learner_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = learner_progress.user_id
        AND profiles.account_status <> 'pending_consent'
    )
  );

DROP POLICY IF EXISTS learner_progress_update_own ON public.learner_progress;
CREATE POLICY learner_progress_update_own
  ON public.learner_progress
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = learner_progress.user_id
        AND profiles.account_status <> 'pending_consent'
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = learner_progress.user_id
        AND profiles.account_status <> 'pending_consent'
    )
  );

DROP FUNCTION IF EXISTS public.is_account_declined(uuid);

COMMIT;
