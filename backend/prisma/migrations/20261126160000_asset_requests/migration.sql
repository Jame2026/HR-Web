CREATE TABLE public.it_asset_requests (
  id UUID PRIMARY KEY,
  branch_id UUID NOT NULL REFERENCES public.branches(id),
  employee_id UUID NOT NULL REFERENCES public.employees(id),
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX it_asset_requests_branch_id_idx ON public.it_asset_requests(branch_id);
CREATE INDEX it_asset_requests_employee_id_idx ON public.it_asset_requests(employee_id);
ALTER TABLE public.it_asset_requests ENABLE ROW LEVEL SECURITY;
