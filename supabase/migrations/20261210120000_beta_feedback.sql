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
  -- Parent or teacher account email, or an invite address for a guest.
  -- A learner note stores the linked parent's account email only.
  email text,
  -- Optional free text.
  message text,
  -- love_it, idea, or issue. Null when no chip was chosen.
  category text,
  -- Viewport at send time, such as 390x844.
  viewport text,
  user_agent text,

  CONSTRAINT beta_feedback_page_path_check
    CHECK (char_length(page_path) BETWEEN 1 AND 200 AND page_path LIKE '/%'),
  CONSTRAINT beta_feedback_email_check
    CHECK (email IS NULL OR (char_length(email) <= 254 AND email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  CONSTRAINT beta_feedback_message_check
    CHECK (message IS NULL OR char_length(message) <= 2000),
  CONSTRAINT beta_feedback_category_check
    CHECK (category IS NULL OR category IN ('love_it', 'idea', 'issue')),
  CONSTRAINT beta_feedback_viewport_check
    CHECK (viewport IS NULL OR (char_length(viewport) <= 32 AND viewport ~ '^[0-9]{2,5}x[0-9]{2,5}$')),
  CONSTRAINT beta_feedback_user_agent_check
    CHECK (user_agent IS NULL OR char_length(user_agent) <= 300)
);

ALTER TABLE public.beta_feedback ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.beta_feedback ADD COLUMN IF NOT EXISTS viewport text;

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

-- =============================================================================
-- Wrap-up survey. Same privacy rule: user_id is a parent or teacher, or null.
-- Never a learner id. Insert-only for clients. NOT APPLIED anywhere yet.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.beta_survey_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  email text,
  return_likelihood text NOT NULL,
  return_follow_up text,
  area_academy text NOT NULL,
  area_academy_follow_up text,
  area_launchpad text NOT NULL,
  area_launchpad_follow_up text,
  area_vault text NOT NULL,
  area_vault_follow_up text,
  child_reaction text,
  other_share text,
  user_agent text,
  viewport text,

  CONSTRAINT beta_survey_return_check
    CHECK (return_likelihood IN (
      'very_likely', 'somewhat_likely', 'not_sure', 'somewhat_unlikely', 'very_unlikely'
    )),
  CONSTRAINT beta_survey_academy_check
    CHECK (area_academy IN ('great', 'okay', 'needs_work', 'didnt_try')),
  CONSTRAINT beta_survey_launchpad_check
    CHECK (area_launchpad IN ('great', 'okay', 'needs_work', 'didnt_try')),
  CONSTRAINT beta_survey_vault_check
    CHECK (area_vault IN ('great', 'okay', 'needs_work', 'didnt_try')),
  CONSTRAINT beta_survey_email_check
    CHECK (email IS NULL OR (char_length(email) <= 254 AND email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')),
  CONSTRAINT beta_survey_return_follow_up_check
    CHECK (return_follow_up IS NULL OR char_length(return_follow_up) <= 2000),
  CONSTRAINT beta_survey_academy_follow_up_check
    CHECK (area_academy_follow_up IS NULL OR char_length(area_academy_follow_up) <= 2000),
  CONSTRAINT beta_survey_launchpad_follow_up_check
    CHECK (area_launchpad_follow_up IS NULL OR char_length(area_launchpad_follow_up) <= 2000),
  CONSTRAINT beta_survey_vault_follow_up_check
    CHECK (area_vault_follow_up IS NULL OR char_length(area_vault_follow_up) <= 2000),
  CONSTRAINT beta_survey_child_reaction_check
    CHECK (child_reaction IS NULL OR char_length(child_reaction) <= 2000),
  CONSTRAINT beta_survey_other_share_check
    CHECK (other_share IS NULL OR char_length(other_share) <= 2000),
  CONSTRAINT beta_survey_user_agent_check
    CHECK (user_agent IS NULL OR char_length(user_agent) <= 300),
  CONSTRAINT beta_survey_viewport_check
    CHECK (viewport IS NULL OR (char_length(viewport) <= 32 AND viewport ~ '^[0-9]{2,5}x[0-9]{2,5}$'))
);

COMMENT ON TABLE public.beta_survey_responses IS
  'Wrap-up survey. user_id is a parent or teacher account, or null. Never a learner id. Insert-only for clients.';

COMMENT ON COLUMN public.beta_survey_responses.user_id IS
  'auth.users id of a parent or teacher account, or null. Never a learner id.';

REVOKE ALL ON TABLE public.beta_survey_responses FROM PUBLIC, anon, authenticated;
GRANT INSERT ON TABLE public.beta_survey_responses TO anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.beta_survey_responses TO service_role;

ALTER TABLE public.beta_survey_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS beta_survey_insert_guest ON public.beta_survey_responses;
CREATE POLICY beta_survey_insert_guest
  ON public.beta_survey_responses
  FOR INSERT
  TO anon
  WITH CHECK (user_id IS NULL);

DROP POLICY IF EXISTS beta_survey_insert_adult ON public.beta_survey_responses;
CREATE POLICY beta_survey_insert_adult
  ON public.beta_survey_responses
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

DROP TRIGGER IF EXISTS beta_survey_user_id_is_adult ON public.beta_survey_responses;
CREATE TRIGGER beta_survey_user_id_is_adult
  BEFORE INSERT OR UPDATE ON public.beta_survey_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.beta_feedback_user_id_is_adult();
