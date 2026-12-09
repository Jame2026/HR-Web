-- Late check-in / early check-out reasons, measured against the employee's own
-- shift for that weekday (their active schedule template's `days` entry).
--
-- `late_minutes`, `early_leave_minutes` and `early_checkout_reason` already exist.
-- This adds the pieces the reason rule needs to be enforceable and reportable:
--   late_reason        what the employee typed at check-in
--   is_late            explicit flag, so reports never re-derive it from minutes
--   is_early_checkout  explicit flag for the check-out side
--   early_minutes      minutes before shift end, kept separate from the legacy
--                      early_leave_minutes so the grace-change does not rewrite history

ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS late_reason TEXT;
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS is_late BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS is_early_checkout BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS early_minutes INTEGER NOT NULL DEFAULT 0;

-- Backfill from the columns that already carry the same meaning, so historical
-- rows report consistently in the history table. No row is deleted or altered
-- beyond these derived flags.
UPDATE public.attendance_records
SET is_late = true
WHERE is_late = false
  AND (status = 'late' OR coalesce(late_minutes, 0) > 0);

UPDATE public.attendance_records
SET is_early_checkout = true,
    early_minutes = coalesce(early_leave_minutes, 0)
WHERE is_early_checkout = false
  AND (coalesce(early_leave_minutes, 0) > 0 OR early_checkout_reason IS NOT NULL);

-- A reason must never be blank whitespace; treat empty/whitespace-only as absent
-- so the history table does not render an empty label.
UPDATE public.attendance_records
SET late_reason = NULL
WHERE late_reason IS NOT NULL AND btrim(late_reason) = '';
UPDATE public.attendance_records
SET early_checkout_reason = NULL
WHERE early_checkout_reason IS NOT NULL AND btrim(early_checkout_reason) = '';

-- Reports read "late rows for a period" and "early rows for a period".
CREATE INDEX IF NOT EXISTS idx_attendance_late
  ON public.attendance_records (date)
  WHERE is_late = true AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_attendance_early_checkout
  ON public.attendance_records (date)
  WHERE is_early_checkout = true AND deleted_at IS NULL;

-- Records are updated in place at check-out, which the table-level policy must allow.
DROP POLICY IF EXISTS "Allow all authenticated update attendance_records" ON public.attendance_records;
CREATE POLICY "Allow all authenticated update attendance_records" ON public.attendance_records
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
