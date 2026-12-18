BEGIN;

CREATE TABLE IF NOT EXISTS public.attendance_schedule_overrides (
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  date date NOT NULL,
  state text NOT NULL DEFAULT 'off' CHECK (state IN ('shift', 'off')),
  shift_id uuid REFERENCES public.shifts(id) ON DELETE CASCADE,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (employee_id, date),
  CONSTRAINT attendance_schedule_overrides_shift_state_check CHECK (
    (state = 'off' AND shift_id IS NULL) OR (state = 'shift' AND shift_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_attendance_schedule_overrides_shift_id
  ON public.attendance_schedule_overrides (shift_id);

ALTER TABLE public.attendance_schedule_overrides ENABLE ROW LEVEL SECURITY;

COMMIT;
