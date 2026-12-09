-- Global app-shell delta-sync (Layer 4) support:

ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();
ALTER TABLE public.leave_requests ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'public.employees',
    'public.announcements',
    'public.notifications',
    'public.leave_requests',
    'public.attendance_records',
    'public.holidays',
    'public.departments',
    'public.branches',
    'public.positions',
    'public.contract_types',
    'public.employee_types',
    'public.job_statuses',
    'public.leave_types'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_%s_updated_at ON %I.%I',
      (string_to_array(t, '.'))[2], (string_to_array(t, '.'))[1], (string_to_array(t, '.'))[2]
    );
    EXECUTE format(
      'CREATE TRIGGER trg_%1$s_updated_at BEFORE UPDATE ON %2$I.%3$I
       FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()',
      (string_to_array(t, '.'))[2], (string_to_array(t, '.'))[1], (string_to_array(t, '.'))[2]
    );
  END LOOP;
END;
$$;


CREATE INDEX IF NOT EXISTS idx_employees_updated_at ON public.employees (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_updated_at ON public.announcements (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_updated ON public.notifications (recipient_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_updated_at ON public.notifications (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_requests_updated_at ON public.leave_requests (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_records_updated_at ON public.attendance_records (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_holidays_updated_at ON public.holidays (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_departments_updated_at ON public.departments (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_branches_updated_at ON public.branches (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_positions_updated_at ON public.positions (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_contract_types_updated_at ON public.contract_types (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_employee_types_updated_at ON public.employee_types (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_job_statuses_updated_at ON public.job_statuses (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_types_updated_at ON public.leave_types (updated_at DESC);
