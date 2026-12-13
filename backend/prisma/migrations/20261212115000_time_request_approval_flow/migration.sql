CREATE TABLE public.time_request_approval_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sort_order integer NOT NULL UNIQUE,
  mode text NOT NULL CHECK (mode IN ('supervisor', 'and', 'or')),
  business_units text[] NOT NULL DEFAULT '{}',
  sites text[] NOT NULL DEFAULT '{}',
  departments text[] NOT NULL DEFAULT '{}',
  positions text[] NOT NULL DEFAULT '{}',
  employee_types text[] NOT NULL DEFAULT '{}'
);

CREATE TABLE public.time_request_approval_progress (
  request_id uuid PRIMARY KEY REFERENCES public.time_requests(id) ON DELETE CASCADE ON UPDATE NO ACTION,
  mode text NOT NULL CHECK (mode IN ('supervisor', 'and', 'or')),
  reviewer_ids uuid[] NOT NULL,
  approved_ids uuid[] NOT NULL DEFAULT '{}'
);

ALTER TABLE public.time_request_approval_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_request_approval_progress ENABLE ROW LEVEL SECURITY;
