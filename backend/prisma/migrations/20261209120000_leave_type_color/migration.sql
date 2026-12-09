
ALTER TABLE public.leave_types
  ADD COLUMN IF NOT EXISTS color TEXT;
ALTER TABLE public.leave_types
  ADD COLUMN IF NOT EXISTS short_code TEXT;

UPDATE public.leave_types
SET color = CASE upper(code)
  WHEN 'AL' THEN '#10B981'
  WHEN 'SL' THEN '#F43F5E'
  WHEN 'UL' THEN '#64748B'
  WHEN 'UP' THEN '#64748B'
  WHEN 'CL' THEN '#14B8A6'
  WHEN 'ML' THEN '#EC4899'
  WHEN 'SP' THEN '#F59E0B'
  WHEN 'PL' THEN '#6366F1'
  WHEN 'BL' THEN '#8B5CF6'
  WHEN 'STL' THEN '#0EA5E9'
  ELSE '#3B82F6'
END
WHERE color IS NULL OR btrim(color) = '';

UPDATE public.leave_types
SET color = NULL
WHERE color IS NOT NULL AND color !~ '^#[0-9A-Fa-f]{6}$';

UPDATE public.leave_types
SET short_code = upper(code)
WHERE short_code IS NULL OR btrim(short_code) = '';

CREATE INDEX IF NOT EXISTS idx_leave_types_active
  ON public.leave_types (is_active)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_leave_requests_employee_dates
  ON public.leave_requests (employee_id, start_date, end_date)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_leave_requests_status
  ON public.leave_requests (status)
  WHERE deleted_at IS NULL;
