-- Employee lifecycle statuses are managed by Exit Settings, so they cannot be
-- restricted to the original hard-coded status list.
ALTER TABLE public.employees
  DROP CONSTRAINT IF EXISTS employees_status_check;

ALTER TABLE public.employees
  ADD CONSTRAINT employees_status_check
  CHECK (status IS NOT NULL AND length(trim(status)) BETWEEN 1 AND 80);
