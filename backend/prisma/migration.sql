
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


ALTER TABLE public.employees
  DROP CONSTRAINT IF EXISTS employees_status_check;

ALTER TABLE public.employees
  ADD CONSTRAINT employees_status_check
  CHECK (status IS NOT NULL AND length(trim(status)) BETWEEN 1 AND 80);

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

BEGIN;
CREATE TABLE public.attendance_geofence_days (
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  date date NOT NULL,
  state jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (employee_id, date)
);
ALTER TABLE public.attendance_geofence_days ENABLE ROW LEVEL SECURITY;
COMMIT;

BEGIN;
ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_action_check;
ALTER TABLE public.audit_logs ADD CONSTRAINT audit_logs_action_check CHECK (
  action = ANY (ARRAY['created', 'updated', 'approved', 'rejected', 'deleted', 'processed', 'cancelled'])
  OR (module = 'it' AND action = ANY (ARRAY[
    'Created', 'Assigned', 'Returned', 'Updated', 'Maintenance', 'Status Change',
    'Deleted', 'Record Updated', 'Record Deleted'
  ]))
);
COMMIT;

CREATE TABLE public.it_asset_requests (
  id UUID PRIMARY KEY,
  branch_id UUID NOT NULL REFERENCES public.branches(id),
  employee_id UUID REFERENCES public.employees(id),
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX it_asset_requests_branch_id_idx ON public.it_asset_requests(branch_id);
CREATE INDEX it_asset_requests_employee_id_idx ON public.it_asset_requests(employee_id);
ALTER TABLE public.it_asset_requests ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.it_asset_approval_settings (
  branch_id UUID PRIMARY KEY REFERENCES public.branches(id),
  bu_user_id UUID NOT NULL REFERENCES auth.users(id),
  finance_user_id UUID NOT NULL REFERENCES auth.users(id),
  approval_mode VARCHAR(3) NOT NULL DEFAULT 'AND',
  revision UUID NOT NULL,
  updated_by UUID NOT NULL REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT it_asset_approval_distinct_users CHECK (bu_user_id <> finance_user_id),
  CONSTRAINT it_asset_approval_mode_valid CHECK (approval_mode IN ('AND', 'OR'))
);
ALTER TABLE public.it_asset_approval_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."it_assets"
    ADD COLUMN "brand" TEXT,
    ADD COLUMN "branch_model" TEXT,
    ADD COLUMN "specs" TEXT;

ALTER TABLE public.employee_movements
    ADD COLUMN IF NOT EXISTS employee_delta jsonb,
    ADD COLUMN IF NOT EXISTS application_status text,
    ADD COLUMN IF NOT EXISTS application_error text,
    ADD COLUMN IF NOT EXISTS applied_at timestamptz(6),
    ADD COLUMN IF NOT EXISTS authorized_by uuid;

DO $$
BEGIN
    ALTER TABLE public.employee_movements
        ADD CONSTRAINT employee_movements_application_status_check
        CHECK (application_status IS NULL OR application_status IN ('pending', 'applied', 'blocked'));
EXCEPTION
    WHEN duplicate_object THEN NULL;
END
$$;

CREATE INDEX IF NOT EXISTS idx_employee_movements_due
    ON public.employee_movements (application_status, effective_date);

ALTER TABLE public.it_assets
    ADD COLUMN IF NOT EXISTS brand text,
    ADD COLUMN IF NOT EXISTS branch_model text,
    ADD COLUMN IF NOT EXISTS specs text;

UPDATE public.leave_type_policies
   SET default_days = 7, updated_at = now()
 WHERE type = 'sick';

INSERT INTO public.leave_type_policies (type, default_days)
VALUES ('sick', 7)
ON CONFLICT (type) DO NOTHING;

ALTER TABLE "public"."it_assets" ADD COLUMN "imei" VARCHAR(32), ADD COLUMN "phone_number" VARCHAR(40);


ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();
ALTER TABLE public.announcements ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();
ALTER TABLE public.leave_requests ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS updated_at timestamptz(6) NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'public.employees',
    'public.announcements',
    'public.notifications',
    'public.leave_requests',
    'public.attendance_records',
    'public.holidays',
    'public.departments',
    'public.branches',
    'public.positions',
    'public.contract_types',
    'public.employee_types',
    'public.job_statuses',
    'public.leave_types'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_%s_updated_at ON %I.%I',
      (string_to_array(t, '.'))[2], (string_to_array(t, '.'))[1], (string_to_array(t, '.'))[2]
    );
    EXECUTE format(
      'CREATE TRIGGER trg_%1$s_updated_at BEFORE UPDATE ON %2$I.%3$I
       FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()',
      (string_to_array(t, '.'))[2], (string_to_array(t, '.'))[1], (string_to_array(t, '.'))[2]
    );
  END LOOP;
END;
$$;


CREATE INDEX IF NOT EXISTS idx_employees_updated_at ON public.employees (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_updated_at ON public.announcements (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_updated ON public.notifications (recipient_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_updated_at ON public.notifications (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_requests_updated_at ON public.leave_requests (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_records_updated_at ON public.attendance_records (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_holidays_updated_at ON public.holidays (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_departments_updated_at ON public.departments (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_branches_updated_at ON public.branches (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_positions_updated_at ON public.positions (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_contract_types_updated_at ON public.contract_types (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_employee_types_updated_at ON public.employee_types (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_job_statuses_updated_at ON public.job_statuses (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_leave_types_updated_at ON public.leave_types (updated_at DESC);

CREATE TABLE public.it_asset_statuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(100) NOT NULL,
  system_state varchar(20) NOT NULL CHECK (system_state IN ('inventory', 'active', 'maintenance', 'retired')),
  color varchar(20) NOT NULL CHECK (color IN ('blue', 'green', 'amber', 'red', 'purple', 'slate') OR color ~ '^#[0-9a-fA-F]{6}$'),
  is_active boolean NOT NULL DEFAULT true,
  is_system boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT it_asset_statuses_assigned_system_only CHECK (system_state <> 'active' OR is_system),
  CONSTRAINT it_asset_statuses_system_active CHECK (NOT is_system OR is_active)
);
CREATE UNIQUE INDEX it_asset_statuses_name_unique ON public.it_asset_statuses (lower(name));
CREATE UNIQUE INDEX it_asset_statuses_system_state_unique ON public.it_asset_statuses (system_state) WHERE is_system;
INSERT INTO public.it_asset_statuses (id, name, system_state, color, is_system) VALUES
 ('00000000-0000-4000-8000-000000000001', 'In Stock', 'inventory', 'blue', true),
 ('00000000-0000-4000-8000-000000000002', 'Assigned', 'active', 'green', true),
 ('00000000-0000-4000-8000-000000000003', 'Under Repair', 'maintenance', 'amber', true),
 ('00000000-0000-4000-8000-000000000004', 'Retired / Decommissioned', 'retired', 'red', true);
ALTER TABLE public.it_assets ADD COLUMN asset_status_id uuid REFERENCES public.it_asset_statuses(id) ON DELETE RESTRICT;
CREATE INDEX it_assets_asset_status_id_idx ON public.it_assets (asset_status_id);
UPDATE public.it_assets a SET asset_status_id = s.id
FROM public.it_asset_statuses s WHERE s.is_system AND s.system_state = a.status;
ALTER TABLE public.it_asset_statuses ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."it_assets" ADD COLUMN "condition_notes" TEXT;

BEGIN;
CREATE TABLE public.it_asset_assignments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id uuid NOT NULL REFERENCES public.it_assets(id) ON DELETE RESTRICT,
    employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
    assigned_at date,
    assign_note text,
    returned_at date,
    return_note text,
    assignment_event_id uuid UNIQUE REFERENCES public.audit_logs(id) ON DELETE SET NULL,
    return_event_id uuid UNIQUE REFERENCES public.audit_logs(id) ON DELETE SET NULL,
    assignment_deleted boolean NOT NULL DEFAULT false,
    return_deleted boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT it_asset_assignments_date_order
        CHECK (assigned_at IS NULL OR returned_at IS NULL OR returned_at >= assigned_at)
);
CREATE INDEX it_asset_assignments_asset_id_assigned_at_idx ON public.it_asset_assignments(asset_id, assigned_at);
CREATE INDEX it_asset_assignments_employee_id_returned_at_idx ON public.it_asset_assignments(employee_id, returned_at);
CREATE UNIQUE INDEX it_asset_assignments_one_open_per_asset
    ON public.it_asset_assignments(asset_id) WHERE returned_at IS NULL AND NOT assignment_deleted;
ALTER TABLE public.it_asset_assignments ENABLE ROW LEVEL SECURITY;
COMMIT;

create table if not exists public.role_permissions (
  role_id    bigint       not null references public.app_roles(id) on delete cascade,
  permission text         not null,
  granted_by text,
  granted_at timestamptz(6) not null default now(),
  primary key (role_id, permission)
);

create index if not exists idx_role_permissions_role_id
  on public.role_permissions (role_id);

insert into public.role_permissions (role_id, permission)
select ar.id, entry
from public.app_roles ar
cross join lateral unnest(ar.allowed_modules) as entry
where entry is not null and btrim(entry) <> ''
on conflict (role_id, permission) do nothing;

alter table public.role_permissions enable row level security;

grant select, insert, update, delete on table public.role_permissions to authenticated;

drop policy if exists "role_permissions_select" on public.role_permissions;
create policy "role_permissions_select"
  on public.role_permissions for select
  to authenticated
  using (true);

drop policy if exists "role_permissions_insert" on public.role_permissions;
create policy "role_permissions_insert"
  on public.role_permissions for insert
  to authenticated
  with check (public.is_super_admin());

drop policy if exists "role_permissions_update" on public.role_permissions;
create policy "role_permissions_update"
  on public.role_permissions for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "role_permissions_delete" on public.role_permissions;
create policy "role_permissions_delete"
  on public.role_permissions for delete
  to authenticated
  using (public.is_super_admin());

create or replace function public.is_global_admin(p_user_id text, p_email text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.user_role_assignments ura
    join public.app_roles ar on ar.id = ura.role_id
    where ura.deleted_at is null
      and ar.branch_id is null
      and (ar.is_admin or '*' = any(ar.allowed_modules))
      and (
        (p_user_id is not null and ura.user_id::text = p_user_id)
        or (p_email is not null and lower(ura.email) = lower(p_email))
      )
  );
$$;

create or replace function public.update_role_permissions(
  p_role_id bigint,
  p_grants jsonb default '[]'::jsonb,
  p_revokes jsonb default '[]'::jsonb,
  p_actor_user_id text default null,
  p_actor_email text default null
)
returns table (allowed_modules text[], permissions text[])
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role          public.app_roles;
  v_grants        text[];
  v_revokes       text[];
  v_revoked_count integer;
  v_modules       text[];
  v_permissions   text[];
begin
  if not public.is_global_admin(p_actor_user_id, p_actor_email) then
    raise exception 'Only a global administrator can change role permissions'
      using errcode = '42501';
  end if;

  select * into v_role from public.app_roles where id = p_role_id for update;
  if v_role.id is null then
    raise exception 'Role not found' using errcode = 'P0002';
  end if;

  if v_role.is_admin and v_role.branch_id is null then
    raise exception 'The Super Admin role is locked' using errcode = '42501';
  end if;

  select coalesce(array_agg(distinct btrim(entry)), '{}')
    into v_grants
    from jsonb_array_elements_text(coalesce(p_grants, '[]'::jsonb)) as entry
   where btrim(entry) <> '';

  select coalesce(array_agg(distinct btrim(entry)), '{}')
    into v_revokes
    from jsonb_array_elements_text(coalesce(p_revokes, '[]'::jsonb)) as entry
   where btrim(entry) <> '';

  if v_grants && v_revokes then
    raise exception 'The same permission cannot be granted and revoked in one save'
      using errcode = '22023';
  end if;

  delete from public.role_permissions rp
   where rp.role_id = p_role_id
     and rp.permission = any(v_revokes);

  get diagnostics v_revoked_count = row_count;
  if v_revoked_count <> coalesce(cardinality(v_revokes), 0) then

    raise exception 'Revoked % permissions but only % were stored',
      coalesce(cardinality(v_revokes), 0), v_revoked_count
      using errcode = 'P0004';
  end if;

  insert into public.role_permissions (role_id, permission, granted_by)
  select p_role_id, entry, p_actor_email
    from unnest(v_grants) as entry
  on conflict (role_id, permission) do nothing;

  if exists (
    select 1 from public.role_permissions
    where role_id = p_role_id and permission = '*'
  ) then
    v_modules := array['*'];
  else
    select coalesce(array_agg(distinct split_part(rp.permission, ':', 1) order by split_part(rp.permission, ':', 1)), '{}')
      into v_modules
      from public.role_permissions rp
     where rp.role_id = p_role_id;
  end if;

  update public.app_roles
     set allowed_modules = v_modules,
         updated_at = now()
   where id = p_role_id;

  select coalesce(array_agg(rp.permission order by rp.permission), '{}')
    into v_permissions
    from public.role_permissions rp
   where rp.role_id = p_role_id;

  allowed_modules := v_modules;
  permissions := v_permissions;
  return next;
end;
$$;

grant execute on function public.is_global_admin(text, text) to authenticated;
grant execute on function public.update_role_permissions(bigint, jsonb, jsonb, text, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.is_global_admin(text, text) to service_role;
    grant execute on function public.update_role_permissions(bigint, jsonb, jsonb, text, text) to service_role;
  end if;
end;
$$;

ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

UPDATE public.schedule_template_assignments a
SET is_active = false,
    deleted_at = now(),
    updated_at = now()
FROM public.schedule_templates t
WHERE t.id = a.template_id
  AND (t.status = 'Disabled' OR t.deleted_at IS NOT NULL)
  AND a.is_active;

DO $$
DECLARE
  duplicate_count INTEGER;
  setting_duplicate_count INTEGER;
BEGIN
  SELECT count(*) INTO duplicate_count
  FROM (
    SELECT employee_id
    FROM public.schedule_template_assignments
    WHERE is_active AND deleted_at IS NULL
    GROUP BY employee_id
    HAVING count(*) > 1
  ) duplicates;

  IF duplicate_count > 0 THEN
    RAISE EXCEPTION
      'Cannot create uniq_active_template_per_employee: % employee(s) still hold more than one active schedule template. Run backend/prisma/sql/find-employees-with-multiple-templates.sql, clean up the rows, then re-run this migration.',
      duplicate_count;
  END IF;

  SELECT count(*) INTO setting_duplicate_count
  FROM (
    SELECT employee_id.value AS employee_id
    FROM public.system_settings s
    CROSS JOIN LATERAL jsonb_array_elements(s.value::jsonb) AS template(item)
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(template.item -> 'assigned_employee_ids') = 'array'
           THEN template.item -> 'assigned_employee_ids' ELSE '[]'::jsonb END
    ) AS employee_id(value)
    WHERE s.key = 'schedule_templates'
      AND coalesce(template.item ->> 'status', 'Active') <> 'Disabled'
    GROUP BY employee_id.value
    HAVING count(*) > 1
  ) setting_duplicates;

  IF setting_duplicate_count > 0 THEN
    RAISE NOTICE
      'WARNING: % employee(s) still hold more than one active template in the schedule_templates JSON setting. The partial index does not cover that store; query 4 of backend/prisma/sql/find-employees-with-multiple-templates.sql lists them.',
      setting_duplicate_count;
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_template_per_employee
  ON public.schedule_template_assignments (employee_id)
  WHERE is_active = true AND deleted_at IS NULL;

DROP POLICY IF EXISTS "Allow all authenticated update schedule_template_assignments" ON public.schedule_template_assignments;
CREATE POLICY "Allow all authenticated update schedule_template_assignments" ON public.schedule_template_assignments
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_sta_active_template
  ON public.schedule_template_assignments (template_id)
  WHERE is_active = true AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sta_active_employee
  ON public.schedule_template_assignments (employee_id)
  WHERE is_active = true AND deleted_at IS NULL;


ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS late_reason TEXT;
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS is_late BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS is_early_checkout BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS early_minutes INTEGER NOT NULL DEFAULT 0;

UPDATE public.attendance_records
SET is_late = true
WHERE is_late = false
  AND (status = 'late' OR coalesce(late_minutes, 0) > 0);

UPDATE public.attendance_records
SET is_early_checkout = true,
    early_minutes = coalesce(early_leave_minutes, 0)
WHERE is_early_checkout = false
  AND (coalesce(early_leave_minutes, 0) > 0 OR early_checkout_reason IS NOT NULL);

UPDATE public.attendance_records
SET late_reason = NULL
WHERE late_reason IS NOT NULL AND btrim(late_reason) = '';
UPDATE public.attendance_records
SET early_checkout_reason = NULL
WHERE early_checkout_reason IS NOT NULL AND btrim(early_checkout_reason) = '';

-- Reports read "late rows for a period" and "early rows for a period".
CREATE INDEX IF NOT EXISTS idx_attendance_late
  ON public.attendance_records (date)
  WHERE is_late = true AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_attendance_early_checkout
  ON public.attendance_records (date)
  WHERE is_early_checkout = true AND deleted_at IS NULL;

-- Records are updated in place at check-out, which the table-level policy must allow.
DROP POLICY IF EXISTS "Allow all authenticated update attendance_records" ON public.attendance_records;
CREATE POLICY "Allow all authenticated update attendance_records" ON public.attendance_records
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);


ALTER TABLE public.leave_types
  ADD COLUMN IF NOT EXISTS color TEXT;
ALTER TABLE public.leave_types
  ADD COLUMN IF NOT EXISTS short_code TEXT;

UPDATE public.leave_types
SET color = CASE upper(code)
  WHEN 'AL' THEN '#10B981'
  WHEN 'SL' THEN '#F43F5E'
  WHEN 'UL' THEN '#64748B'
  WHEN 'UP' THEN '#64748B'
  WHEN 'CL' THEN '#14B8A6'
  WHEN 'ML' THEN '#EC4899'
  WHEN 'SP' THEN '#F59E0B'
  WHEN 'PL' THEN '#6366F1'
  WHEN 'BL' THEN '#8B5CF6'
  WHEN 'STL' THEN '#0EA5E9'
  ELSE '#3B82F6'
END
WHERE color IS NULL OR btrim(color) = '';

UPDATE public.leave_types
SET color = NULL
WHERE color IS NOT NULL AND color !~ '^#[0-9A-Fa-f]{6}$';

UPDATE public.leave_types
SET short_code = upper(code)
WHERE short_code IS NULL OR btrim(short_code) = '';

CREATE INDEX IF NOT EXISTS idx_leave_types_active
  ON public.leave_types (is_active)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_leave_requests_employee_dates
  ON public.leave_requests (employee_id, start_date, end_date)
  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_leave_requests_status
  ON public.leave_requests (status)
  WHERE deleted_at IS NULL;


CREATE TABLE IF NOT EXISTS public.al_carry_forwards (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id      uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  from_year        integer NOT NULL CHECK (from_year BETWEEN 1900 AND 2999),
  to_year          integer NOT NULL CHECK (to_year = from_year + 1),
  year_end_balance numeric(5,1) NOT NULL,
  carried_days     numeric(5,1) NOT NULL,
  forfeited_days   numeric(5,1) NOT NULL,
  processed_at     timestamptz(6) NOT NULL DEFAULT now(),
  processed_by     text,
  CONSTRAINT al_carry_forwards_employee_year_key UNIQUE (employee_id, from_year),
  CONSTRAINT al_carry_forwards_carried_range CHECK (carried_days >= 0 AND carried_days <= 6),
  CONSTRAINT al_carry_forwards_forfeited_non_negative CHECK (forfeited_days >= 0),
  CONSTRAINT al_carry_forwards_balance_half_steps CHECK (
    year_end_balance * 2 = round(year_end_balance * 2)
    AND carried_days * 2 = round(carried_days * 2)
    AND forfeited_days * 2 = round(forfeited_days * 2)
  )
);

CREATE INDEX IF NOT EXISTS al_carry_forwards_to_year_idx
  ON public.al_carry_forwards (to_year, employee_id);

COMMENT ON TABLE public.al_carry_forwards IS
  'One row per employee per completed leave year. carried_days becomes carried_in for to_year.';

ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS al_confirmed_at date;

UPDATE public.employees
   SET al_confirmed_at = COALESCE(start_date, join_date)
 WHERE al_confirmed_at IS NULL
   AND COALESCE(hiring_status, '') NOT ILIKE '%probation%';

COMMENT ON COLUMN public.employees.al_confirmed_at IS
  'Date the employee passed probation and annual leave accrual began. NULL while on probation.';

ALTER TABLE "public"."it_assets"
    ADD COLUMN IF NOT EXISTS "vendor_phone" VARCHAR(40),
    ADD COLUMN IF NOT EXISTS "vendor_telegram" VARCHAR(32);


alter table public.app_roles
  add column if not exists attendance_late_reason  boolean not null default true,
  add column if not exists attendance_early_reason boolean not null default true;

comment on column public.app_roles.attendance_late_reason is
  'When true, this role must enter a reason for a late check-in.';
comment on column public.app_roles.attendance_early_reason is
  'When true, this role must enter a reason for an early check-out.';

