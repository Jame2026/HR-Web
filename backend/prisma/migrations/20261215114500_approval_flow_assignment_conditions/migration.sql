ALTER TABLE public.approval_flow_assignments
  ADD COLUMN IF NOT EXISTS approval_conditions text[] NOT NULL DEFAULT '{}';
