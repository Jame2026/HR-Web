-- Safe to run again on a database where these were already added by hand.
ALTER TABLE public.work_locations ADD COLUMN IF NOT EXISTS clock_in_type text;

ALTER TABLE public.work_locations DROP CONSTRAINT IF EXISTS work_locations_clock_in_type_check;
ALTER TABLE public.work_locations ADD CONSTRAINT work_locations_clock_in_type_check
  CHECK (clock_in_type IN ('face', 'fingerprint', 'phone'));

CREATE UNIQUE INDEX IF NOT EXISTS work_locations_branch_name_unique
  ON public.work_locations (branch_id, lower(btrim(name)))
  WHERE deleted_at IS NULL;
