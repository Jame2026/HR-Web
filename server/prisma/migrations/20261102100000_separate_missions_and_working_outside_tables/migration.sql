-- Separate Missions and Working Outside into their own dedicated database tables

-- Create missions table
CREATE TABLE IF NOT EXISTS public.missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  mission_type TEXT NOT NULL DEFAULT 'Official Mission',
  mission_for TEXT NOT NULL DEFAULT 'daily',
  title TEXT NOT NULL,
  description TEXT,
  remark TEXT,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  from_time TEXT,
  to_time TEXT,
  total_days NUMERIC(5, 2) DEFAULT 1,
  attachment_url TEXT,
  attachment_name TEXT,
  team_employee_ids JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'todo',
  priority TEXT NOT NULL DEFAULT 'medium',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  deleted_by TEXT
);

ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.missions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.missions TO service_role;

DROP POLICY IF EXISTS "missions_select" ON public.missions;
CREATE POLICY "missions_select" ON public.missions FOR SELECT TO authenticated USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "missions_insert" ON public.missions;
CREATE POLICY "missions_insert" ON public.missions FOR INSERT TO authenticated WITH CHECK (deleted_at IS NULL);

DROP POLICY IF EXISTS "missions_update" ON public.missions;
CREATE POLICY "missions_update" ON public.missions FOR UPDATE TO authenticated USING (deleted_at IS NULL) WITH CHECK (true);

DROP POLICY IF EXISTS "missions_delete" ON public.missions;
CREATE POLICY "missions_delete" ON public.missions FOR DELETE TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_missions_employee_id ON public.missions(employee_id);
CREATE INDEX IF NOT EXISTS idx_missions_assigned_by ON public.missions(assigned_by);
CREATE INDEX IF NOT EXISTS idx_missions_branch_id ON public.missions(branch_id);
CREATE INDEX IF NOT EXISTS idx_missions_from_date ON public.missions(from_date);
CREATE INDEX IF NOT EXISTS idx_missions_to_date ON public.missions(to_date);
CREATE INDEX IF NOT EXISTS idx_missions_status ON public.missions(status);

-- Create working_outside table
CREATE TABLE IF NOT EXISTS public.working_outside (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  work_type TEXT NOT NULL DEFAULT 'Outside Work',
  title TEXT NOT NULL,
  description TEXT,
  work_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'in_progress',
  work_status TEXT,
  work_checked_in_at TIMESTAMPTZ,
  work_checked_out_at TIMESTAMPTZ,
  work_lat NUMERIC(9, 6),
  work_lng NUMERIC(9, 6),
  work_accuracy_m INTEGER,
  work_address TEXT,
  work_image_url TEXT,
  work_check_out_lat NUMERIC(9, 6),
  work_check_out_lng NUMERIC(9, 6),
  work_check_out_accuracy_m INTEGER,
  work_check_out_address TEXT,
  work_check_out_image_url TEXT,
  work_media_urls JSONB,
  work_check_out_media_urls JSONB,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  deleted_by TEXT
);

ALTER TABLE public.working_outside ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.working_outside TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.working_outside TO service_role;

DROP POLICY IF EXISTS "working_outside_select" ON public.working_outside;
CREATE POLICY "working_outside_select" ON public.working_outside FOR SELECT TO authenticated USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "working_outside_insert" ON public.working_outside;
CREATE POLICY "working_outside_insert" ON public.working_outside FOR INSERT TO authenticated WITH CHECK (deleted_at IS NULL);

DROP POLICY IF EXISTS "working_outside_update" ON public.working_outside;
CREATE POLICY "working_outside_update" ON public.working_outside FOR UPDATE TO authenticated USING (deleted_at IS NULL) WITH CHECK (true);

DROP POLICY IF EXISTS "working_outside_delete" ON public.working_outside;
CREATE POLICY "working_outside_delete" ON public.working_outside FOR DELETE TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_working_outside_employee_id ON public.working_outside(employee_id);
CREATE INDEX IF NOT EXISTS idx_working_outside_assigned_by ON public.working_outside(assigned_by);
CREATE INDEX IF NOT EXISTS idx_working_outside_branch_id ON public.working_outside(branch_id);
CREATE INDEX IF NOT EXISTS idx_working_outside_work_date ON public.working_outside(work_date);
CREATE INDEX IF NOT EXISTS idx_working_outside_status ON public.working_outside(status);
CREATE INDEX IF NOT EXISTS idx_working_outside_work_status ON public.working_outside(work_status);

