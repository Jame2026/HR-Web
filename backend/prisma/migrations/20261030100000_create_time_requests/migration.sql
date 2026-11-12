-- Create time_requests table
CREATE TABLE IF NOT EXISTS public.time_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  approver_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  date DATE NOT NULL,
  request_type TEXT NOT NULL DEFAULT 'in',
  requested_time_in TIME,
  requested_time_out TIME,
  work_location_id UUID REFERENCES public.work_locations(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  remark TEXT,
  attachment_url TEXT,
  attachment_name TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  approved_by UUID REFERENCES public.employees(id),
  approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

ALTER TABLE public.time_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.time_requests TO authenticated;

DROP POLICY IF EXISTS "time_requests_select" ON public.time_requests;
CREATE POLICY "time_requests_select" ON public.time_requests
  FOR SELECT TO authenticated USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "time_requests_insert" ON public.time_requests;
CREATE POLICY "time_requests_insert" ON public.time_requests
  FOR INSERT TO authenticated WITH CHECK (deleted_at IS NULL);

DROP POLICY IF EXISTS "time_requests_update" ON public.time_requests;
CREATE POLICY "time_requests_update" ON public.time_requests
  FOR UPDATE TO authenticated USING (deleted_at IS NULL) WITH CHECK (true);

DROP POLICY IF EXISTS "time_requests_delete" ON public.time_requests;
CREATE POLICY "time_requests_delete" ON public.time_requests
  FOR DELETE TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_time_requests_employee_id ON public.time_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_time_requests_approver_id ON public.time_requests(approver_id);
CREATE INDEX IF NOT EXISTS idx_time_requests_branch_id ON public.time_requests(branch_id);
CREATE INDEX IF NOT EXISTS idx_time_requests_date ON public.time_requests(date);
CREATE INDEX IF NOT EXISTS idx_time_requests_status ON public.time_requests(status);
