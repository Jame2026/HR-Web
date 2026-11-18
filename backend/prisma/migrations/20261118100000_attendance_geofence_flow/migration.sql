BEGIN;
CREATE TABLE public.attendance_geofence_days (
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  date date NOT NULL,
  state jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (employee_id, date)
);
ALTER TABLE public.attendance_geofence_days ENABLE ROW LEVEL SECURITY;
COMMIT;
