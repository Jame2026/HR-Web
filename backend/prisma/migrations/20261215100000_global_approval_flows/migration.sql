CREATE TABLE IF NOT EXISTS public.approval_flows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  steps jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.approval_flow_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flow_id uuid NOT NULL REFERENCES public.approval_flows(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
  module text NOT NULL,
  priority integer NOT NULL,
  business_units text[] NOT NULL DEFAULT '{}',
  sites text[] NOT NULL DEFAULT '{}',
  departments text[] NOT NULL DEFAULT '{}',
  positions text[] NOT NULL DEFAULT '{}',
  employee_types text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT approval_flow_assignments_module_check CHECK (module = 'time_request')
);

CREATE UNIQUE INDEX IF NOT EXISTS approval_flow_assignments_module_priority_key
  ON public.approval_flow_assignments (module, priority);

CREATE TABLE IF NOT EXISTS public.approval_instances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flow_id uuid NOT NULL REFERENCES public.approval_flows(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
  module text NOT NULL,
  request_id uuid NOT NULL,
  employee_id uuid,
  requester_user_ids text[] NOT NULL DEFAULT '{}',
  participant_user_ids text[] NOT NULL DEFAULT '{}',
  branch_id uuid,
  request_summary jsonb NOT NULL,
  flow_snapshot jsonb NOT NULL,
  current_step integer,
  status text NOT NULL DEFAULT 'pending',
  decisions jsonb NOT NULL DEFAULT '[]',
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT approval_instances_module_check CHECK (module = 'time_request'),
  CONSTRAINT approval_instances_status_check CHECK (status IN ('pending','approved','rejected','cancelled'))
);

CREATE UNIQUE INDEX IF NOT EXISTS approval_instances_module_request_id_key
  ON public.approval_instances (module, request_id);

ALTER TABLE public.approval_flows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_flow_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_instances ENABLE ROW LEVEL SECURITY;
