-- =============================================================================
-- Anonymous beta funnel visits.
-- NOT APPLIED to any project. File only, for review.
-- Apply on the test project first, then the beta database, only with Cath's yes.
--
-- One row per random device id stored in the browser (localStorage, with a
-- sessionStorage / in-memory fallback). No IP, email, user agent, or other PII.
-- No cookies. Clients cannot read or write this table: RLS is on and there
-- are no anon/authenticated policies. Writes go through
-- POST /api/beta/visit, which calls public.record_beta_anonymous_visit
-- with the service role.
-- Safe to re-run.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.beta_anonymous_visits (
  device_id text PRIMARY KEY,
  first_path text NOT NULL,
  last_path text NOT NULL,
  referrer_host text,
  utm_source text,
  landed_at timestamptz NOT NULL DEFAULT now(),
  entered_app_at timestamptz,
  survey_opened_at timestamptz,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  visit_count integer NOT NULL DEFAULT 1,

  CONSTRAINT beta_anonymous_visits_device_id_check
    CHECK (
      char_length(device_id) BETWEEN 36 AND 64
      AND device_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    ),
  CONSTRAINT beta_anonymous_visits_first_path_check
    CHECK (
      char_length(first_path) BETWEEN 1 AND 200
      AND first_path LIKE '/%'
      AND first_path NOT LIKE '//%'
      AND position('?' IN first_path) = 0
      AND position('#' IN first_path) = 0
    ),
  CONSTRAINT beta_anonymous_visits_last_path_check
    CHECK (
      char_length(last_path) BETWEEN 1 AND 200
      AND last_path LIKE '/%'
      AND last_path NOT LIKE '//%'
      AND position('?' IN last_path) = 0
      AND position('#' IN last_path) = 0
    ),
  CONSTRAINT beta_anonymous_visits_referrer_host_check
    CHECK (
      referrer_host IS NULL
      OR (
        char_length(referrer_host) BETWEEN 1 AND 120
        AND referrer_host ~ '^[A-Za-z0-9.-]+$'
      )
    ),
  CONSTRAINT beta_anonymous_visits_utm_source_check
    CHECK (
      utm_source IS NULL
      OR (
        char_length(utm_source) BETWEEN 1 AND 80
        AND utm_source ~ '^[A-Za-z0-9._-]+$'
      )
    ),
  CONSTRAINT beta_anonymous_visits_visit_count_check
    CHECK (visit_count >= 1)
);

COMMENT ON TABLE public.beta_anonymous_visits IS
  'Anonymous beta funnel. Random device id only. No IP, email, user agent, or other PII. No client SELECT, INSERT, UPDATE, or DELETE.';

COMMENT ON COLUMN public.beta_anonymous_visits.device_id IS
  'Random UUID generated in the browser. Not an account id and not a cookie.';

COMMENT ON COLUMN public.beta_anonymous_visits.referrer_host IS
  'Hostname of the landing referrer, or null when same-origin or unknown.';

COMMENT ON COLUMN public.beta_anonymous_visits.utm_source IS
  'Optional utm_source from the landing URL. Letters, digits, dot, underscore, hyphen.';

CREATE INDEX IF NOT EXISTS beta_anonymous_visits_landed_at_idx
  ON public.beta_anonymous_visits (landed_at DESC);

-- Default privileges on hosted Supabase can grant new tables to anon.
-- Strip that. service_role reads for reporting; writes go through the RPC.
REVOKE ALL ON TABLE public.beta_anonymous_visits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.beta_anonymous_visits TO service_role;

ALTER TABLE public.beta_anonymous_visits ENABLE ROW LEVEL SECURITY;

-- Intentionally no anon/authenticated SELECT/INSERT/UPDATE policies:
-- writes go through POST /api/beta/visit via the server-side service-role client.

CREATE OR REPLACE FUNCTION public.record_beta_anonymous_visit(
  p_device_id text,
  p_stage text,
  p_path text,
  p_referrer_host text DEFAULT NULL,
  p_utm_source text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_referrer text;
  v_utm text;
BEGIN
  IF p_device_id IS NULL
     OR char_length(p_device_id) > 64
     OR p_device_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
  THEN
    RAISE EXCEPTION 'invalid device_id';
  END IF;

  IF p_stage IS NULL OR p_stage NOT IN ('landed', 'entered_app', 'survey_opened') THEN
    RAISE EXCEPTION 'invalid stage';
  END IF;

  IF p_path IS NULL
     OR char_length(p_path) < 1
     OR char_length(p_path) > 200
     OR p_path NOT LIKE '/%'
     OR p_path LIKE '//%'
     OR position('?' IN p_path) > 0
     OR position('#' IN p_path) > 0
  THEN
    RAISE EXCEPTION 'invalid path';
  END IF;

  v_referrer := NULLIF(btrim(COALESCE(p_referrer_host, '')), '');
  IF v_referrer IS NOT NULL AND (
       char_length(v_referrer) > 120
       OR v_referrer !~ '^[A-Za-z0-9.-]+$'
     )
  THEN
    v_referrer := NULL;
  END IF;

  v_utm := NULLIF(btrim(COALESCE(p_utm_source, '')), '');
  IF v_utm IS NOT NULL AND (
       char_length(v_utm) > 80
       OR v_utm !~ '^[A-Za-z0-9._-]+$'
     )
  THEN
    v_utm := NULL;
  END IF;

  INSERT INTO public.beta_anonymous_visits (
    device_id,
    first_path,
    last_path,
    referrer_host,
    utm_source,
    landed_at,
    entered_app_at,
    survey_opened_at,
    last_seen_at,
    visit_count
  ) VALUES (
    p_device_id,
    p_path,
    p_path,
    v_referrer,
    v_utm,
    now(),
    CASE WHEN p_stage = 'entered_app' THEN now() ELSE NULL END,
    CASE WHEN p_stage = 'survey_opened' THEN now() ELSE NULL END,
    now(),
    1
  )
  ON CONFLICT (device_id) DO UPDATE SET
    last_path = EXCLUDED.last_path,
    last_seen_at = now(),
    visit_count = public.beta_anonymous_visits.visit_count + 1,
    entered_app_at = CASE
      WHEN p_stage = 'entered_app'
        THEN COALESCE(public.beta_anonymous_visits.entered_app_at, now())
      ELSE public.beta_anonymous_visits.entered_app_at
    END,
    survey_opened_at = CASE
      WHEN p_stage = 'survey_opened'
        THEN COALESCE(public.beta_anonymous_visits.survey_opened_at, now())
      ELSE public.beta_anonymous_visits.survey_opened_at
    END,
    referrer_host = COALESCE(public.beta_anonymous_visits.referrer_host, EXCLUDED.referrer_host),
    utm_source = COALESCE(public.beta_anonymous_visits.utm_source, EXCLUDED.utm_source);
END;
$$;

COMMENT ON FUNCTION public.record_beta_anonymous_visit(text, text, text, text, text) IS
  'Upsert one anonymous beta visit. Callable only with the service role.';

REVOKE ALL ON FUNCTION public.record_beta_anonymous_visit(text, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_beta_anonymous_visit(text, text, text, text, text)
  TO service_role;
