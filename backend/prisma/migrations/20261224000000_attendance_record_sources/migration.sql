-- How and by whom each attendance time was recorded. Existing rows stay empty ("Not recorded").
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS clock_in_source text,
  ADD COLUMN IF NOT EXISTS clock_in_recorded_by text,
  ADD COLUMN IF NOT EXISTS clock_in_recorded_at timestamptz(6),
  ADD COLUMN IF NOT EXISTS clock_out_source text,
  ADD COLUMN IF NOT EXISTS clock_out_recorded_by text,
  ADD COLUMN IF NOT EXISTS clock_out_recorded_at timestamptz(6),
  ADD COLUMN IF NOT EXISTS edited_at timestamptz(6);
