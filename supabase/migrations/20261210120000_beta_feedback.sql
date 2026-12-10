-- =============================================================================
-- Beta feedback capture (parents and guests).
-- NOT APPLIED to any project. File only, for review.
--
-- One row per submission from the always-on Feedback button.
-- Privacy: no child data. user_id is only ever a parent or teacher account.
-- Signed-in learners never see the button and cannot insert (see policies).
-- Safe to re-run.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.beta_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Route the button was opened from, no query string.
  page_path text NOT NULL,
  -- Parent or teacher account only. Null for guests.
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  -- Optional. Pre-filled from the account, blank for guests, editable.
  email text,
  -- Optional free text.
  message text,
  user_agent text,

  CONSTRAINT beta_feedback_page_path_check
    CHECK (char_length(page_path) BETWEEN 1 AND 200 AND page_path LIKE '/%'),
  CONSTRAINT beta_feedback_email_check
    CHECK (email IS NULL OR (char_length(email) <= 254 AND email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  CONSTRAINT beta_feedback_message_check
    CHECK (message IS NULL OR char_length(message) <= 2000),
  CONSTRAINT beta_feedback_user_agent_check
    CHECK (user_agent IS NULL OR char_length(user_agent) <= 300)
);

COMMENT ON TABLE public.beta_feedback IS
  'Beta feedback from parents and guests. Never holds a learner identifier. Insert-only for clients; read with the service role.';

COMMENT ON COLUMN public.beta_feedback.user_id IS
  'auth.users id of a parent or teacher account. Null for guests. Never a learner.';

CREATE INDEX IF NOT EXISTS beta_feedback_created_at_idx
  ON public.beta_feedback (created_at DESC);

-- Default privileges on hosted Supabase can grant new tables to anon.
-- Strip that, then allow INSERT only. No SELECT for client roles.
REVOKE ALL ON TABLE public.beta_feedback FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.beta_feedback TO anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.beta_feedback TO service_role;

ALTER TABLE public.beta_feedback ENABLE ROW LEVEL SECURITY;

-- Guests (no session): insert only, and only with no user id.
DROP POLICY IF EXISTS beta_feedback_insert_guest ON public.beta_feedback;
CREATE POLICY beta_feedback_insert_guest
  ON public.beta_feedback
  FOR INSERT
  TO anon
  WITH CHECK (user_id IS NULL);

-- Signed-in parents and teachers: insert only, tagged with their own id.
-- A signed-in learner (account_role child) matches no policy, so is refused.
DROP POLICY IF EXISTS beta_feedback_insert_adult ON public.beta_feedback;
CREATE POLICY beta_feedback_insert_adult
  ON public.beta_feedback
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = auth.uid()
        AND p.account_role IN ('parent_master', 'teacher')
    )
  );

-- There is no SELECT, UPDATE or DELETE policy: clients cannot read or change
-- feedback. service_role bypasses RLS and is the read path.
