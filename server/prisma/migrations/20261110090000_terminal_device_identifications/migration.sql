CREATE TABLE IF NOT EXISTS public.terminal_device_identifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  device_uuid text NOT NULL UNIQUE,
  device_label text NOT NULL,
  manufacturer text NOT NULL DEFAULT 'Unknown',
  os text NOT NULL,
  model_info text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  registered_by uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS terminal_device_identifications_employee_status_idx
  ON public.terminal_device_identifications (employee_id, status);
CREATE INDEX IF NOT EXISTS terminal_device_identifications_status_created_idx
  ON public.terminal_device_identifications (status, created_at DESC);

ALTER TABLE public.terminal_device_identifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.terminal_device_identifications TO service_role;

DROP POLICY IF EXISTS terminal_device_identifications_service_role ON public.terminal_device_identifications;
CREATE POLICY terminal_device_identifications_service_role
  ON public.terminal_device_identifications
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);
