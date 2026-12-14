-- Needs Cath's direct yes before applying to production.
-- Nullable so survey rows saved before this column stay valid.
-- Do not apply this file to production until Cath says yes.

ALTER TABLE public.beta_survey_responses
  ADD COLUMN IF NOT EXISTS praise_consent boolean NULL;

COMMENT ON COLUMN public.beta_survey_responses.praise_consent IS
  'Whether these comments may be shared, first name only, as praise. Null on rows saved before this column.';
