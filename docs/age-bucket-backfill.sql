-- NOT RUN. Backfill profiles.age_bucket only where it is still null.
-- Birth year is not a column on current databases: 20261015180000 dropped
-- profiles.birth_year after the age check. What remains from that check is
-- profiles.age_band (under_16, 16_to_17, 18_plus), which was computed from
-- the birth year and then the year was discarded.
--
-- under_16 covers both under_13 and ages 13-15, so it cannot be mapped to
-- one bucket. Those rows stay null (Level 4 still fails closed).
-- 16_to_17 and 18_plus map cleanly.
--
-- If a future snapshot still has profiles.birth_year, the second statement
-- uses the same conservative age as sign-up: current year - birth year - 1.

-- Unambiguous bands only.
update public.profiles
set age_bucket = case age_band
  when '16_to_17' then 'teen_13_17'
  when '18_plus' then 'adult_18_plus'
  else age_bucket
end
where age_bucket is null
  and age_band in ('16_to_17', '18_plus');

-- Only if birth_year still exists. Skip this statement on current prod/test.
-- update public.profiles
-- set age_bucket = case
--   when (extract(year from current_date)::integer - birth_year - 1) < 13 then 'under_13'
--   when (extract(year from current_date)::integer - birth_year - 1) < 18 then 'teen_13_17'
--   else 'adult_18_plus'
-- end
-- where age_bucket is null
--   and birth_year is not null;
