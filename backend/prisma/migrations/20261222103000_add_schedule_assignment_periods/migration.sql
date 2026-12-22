ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS effective_from DATE NOT NULL DEFAULT DATE '2000-01-01';

ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS effective_to DATE;

ALTER TABLE public.schedule_template_assignments
  DROP CONSTRAINT IF EXISTS chk_sta_effective_range;

ALTER TABLE public.schedule_template_assignments
  ADD CONSTRAINT chk_sta_effective_range
  CHECK (effective_to IS NULL OR effective_to >= effective_from);

DROP INDEX IF EXISTS public.uniq_active_template_per_employee;

ALTER TABLE public.schedule_template_assignments
  DROP CONSTRAINT IF EXISTS uq_template_employee;

DROP INDEX IF EXISTS public.uq_template_employee;

CREATE UNIQUE INDEX IF NOT EXISTS uq_template_employee_period
  ON public.schedule_template_assignments (template_id, employee_id, effective_from);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_open_active_template_per_employee
  ON public.schedule_template_assignments (employee_id)
  WHERE is_active = true AND deleted_at IS NULL AND effective_to IS NULL;

CREATE INDEX IF NOT EXISTS idx_sta_employee_effective_period
  ON public.schedule_template_assignments (employee_id, effective_from, effective_to)
  WHERE deleted_at IS NULL;
