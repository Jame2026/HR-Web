CREATE TABLE IF NOT EXISTS public.leave_approval_flows (
  id text PRIMARY KEY,
  unit_id text NOT NULL UNIQUE,
  unit_name text NOT NULL,
  is_site boolean DEFAULT false,
  flow_name text DEFAULT '',
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  apply_to jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.leave_approval_groups (
  id text PRIMARY KEY,
  flow_name text NOT NULL,
  sort_order integer DEFAULT 15,
  sites text[] DEFAULT '{}',
  departments text[] DEFAULT '{}',
  positions text[] DEFAULT '{}',
  employee_types text[] DEFAULT '{}',
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.leave_approval_groups
  ADD COLUMN IF NOT EXISTS business_units text[] NOT NULL DEFAULT '{}';
