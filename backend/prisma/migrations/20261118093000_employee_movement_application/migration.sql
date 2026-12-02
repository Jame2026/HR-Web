ALTER TABLE public.employee_movements
  ADD COLUMN employee_delta jsonb,
  ADD COLUMN application_status text,
  ADD COLUMN application_error text,
  ADD COLUMN applied_at timestamptz(6),
  ADD COLUMN authorized_by uuid,
  ADD CONSTRAINT employee_movements_application_status_check
    CHECK (application_status IS NULL OR application_status IN ('pending', 'applied', 'blocked'));

CREATE INDEX idx_employee_movements_due
  ON public.employee_movements (application_status, effective_date);
