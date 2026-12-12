-- =============================================================================
-- Beta feedback capture.
-- NOT APPLIED to any project. File only, for review.
--
-- One row per submission from the always-on Feedback button.
-- Privacy: user_id is always a parent or teacher auth id, or null.
-- It is never a learner id. A signed-in learner's note is written by the
-- server with the service role and attributed to their linked parent.
-- There is no client insert policy for a learner.
-- Safe to re-run.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.beta_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Route the button was opened from, no query string.
  page_path text NOT NULL,
  -- Parent or teacher auth id, or null. Never a learner id.
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  -- Parent or teacher account email, or the optional address a guest typed.
  -- A learner note stores the linked parent's account email only.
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
  'Beta feedback. user_id is a parent or teacher account, or null. Never a learner id. Insert-only for clients. Learner notes are written with the service role. No client SELECT, UPDATE, or DELETE.';

COMMENT ON COLUMN public.beta_feedback.user_id IS
  'auth.users id of a parent or teacher account, or null. Never a learner id.';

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
-- A signed-in learner matches no policy. The server writes that note with
-- the service role, and user_id is the linked parent, never the learner.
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
-- The trigger still rejects a learner id, including a service-role write.

CREATE OR REPLACE FUNCTION public.beta_feedback_user_id_is_adult()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  role text;
BEGIN
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT p.account_role INTO role
  FROM public.profiles AS p
  WHERE p.id = NEW.user_id;

  IF role IS DISTINCT FROM 'parent_master' AND role IS DISTINCT FROM 'teacher' THEN
    RAISE EXCEPTION 'beta_feedback.user_id must be a parent or teacher, or null';
  END IF;

  RETURN NEW;
END;
$$;

-- Inserters need EXECUTE so the trigger can run. Calling it directly does
-- nothing useful: Postgres only allows trigger functions from a trigger.
REVOKE ALL ON FUNCTION public.beta_feedback_user_id_is_adult() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.beta_feedback_user_id_is_adult() TO anon, authenticated, service_role;

DROP TRIGGER IF EXISTS beta_feedback_user_id_is_adult ON public.beta_feedback;
CREATE TRIGGER beta_feedback_user_id_is_adult
  BEFORE INSERT OR UPDATE ON public.beta_feedback
  FOR EACH ROW
  EXECUTE FUNCTION public.beta_feedback_user_id_is_adult();
