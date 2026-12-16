-- Needs Cath's direct yes before applying to production. Apply together with the matching app release.
-- Renames the already-applied consent column. Safe to replay.
--
-- Checked on nga-test and NGA App: no view, function, trigger or RLS policy
-- names this column. Insert policies and beta_survey_user_id_is_adult check
-- user_id only. Table grants (anon/authenticated INSERT, service_role
-- SELECT and INSERT) are on the table, so they stay with the column.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'beta_survey_responses'
      AND column_name = 'praise_consent'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'beta_survey_responses'
      AND column_name = 'quote_consent'
  ) THEN
    ALTER TABLE public.beta_survey_responses
      RENAME COLUMN praise_consent TO quote_consent;
  END IF;
END
$$;

COMMENT ON COLUMN public.beta_survey_responses.quote_consent IS
  'Yes or no to quoting the parent''s survey comments on our website and social media, first name only. Null for rows submitted before the question existed.';
