-- ==========================================================================
-- hrmsystem - consolidated database structure
--
-- Generated from backend/prisma/migrations: all 210 migrations concatenated
-- in the order Prisma applies them (directory name, string order).
--
-- The individual folders under prisma/migrations/ stay the source of truth.
-- Regenerate this file rather than editing it by hand; an edit here changes
-- nothing about what `prisma migrate` does.
--
-- Scope: builds a fresh database in one pass. It is NOT idempotent - the
-- initial schema uses bare CREATE TABLE, so re-running it against a database
-- that already has these tables will fail.
--
-- Do not wrap this file in a single transaction: three migrations open and
-- commit their own (20261118100000, 20261120120000, 20261205040000), and an
-- inner COMMIT would close the outer one early.
--
-- The Supabase-managed `auth` schema is deliberately absent. No migration
-- creates it, because Supabase provisions it.
-- ==========================================================================

-- -----------------------------------------------------------------------------
-- 001/210  20260714164352_initial_schema
-- -----------------------------------------------------------------------------
-- HR Management System — initial schema
-- Reconstructed from frontend Supabase queries (src/pages/**, src/hooks/**, src/components/**)

create extension if not exists pgcrypto;

-- =========================================================================
-- branches
-- =========================================================================
create table branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location text not null,
  manager_name text,
  employee_count int not null default 0,
  status text not null default 'active' check (status in ('active','inactive','pending')),
  created_at timestamptz not null default now()
);

-- =========================================================================
-- employees
-- =========================================================================
create table employees (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  email text not null unique,
  phone text,
  role text,
  department text,
  branch_id uuid references branches(id) on delete set null,
  status text not null default 'active' check (status in ('active','on_leave','inactive','suspended','onboarding')),
  join_date date not null default current_date,
  avatar_url text,
  reports_to uuid references employees(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table branches add column manager_id uuid references employees(id) on delete set null;

-- =========================================================================
-- onboarding
-- =========================================================================
create table onboarding_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  stage text not null default 'document' check (stage in ('document','it_setup','training','complete')),
  day_count int not null default 0,
  status text not null default 'pending' check (status in ('pending','approved','completed')),
  requested_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table onboarding_documents (
  id uuid primary key default gen_random_uuid(),
  onboarding_request_id uuid not null references onboarding_requests(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  document_name text not null,
  document_type text,
  stage text check (stage in ('document','it_setup','training','complete')),
  status text not null default 'pending' check (status in ('pending','complete')),
  file_url text,
  file_name text,
  notes text,
  uploaded_at timestamptz,
  created_at timestamptz not null default now()
);

create table onboarding_checklist_tasks (
  id uuid primary key default gen_random_uuid(),
  onboarding_request_id uuid not null references onboarding_requests(id) on delete cascade,
  task_name text not null,
  description text,
  category text check (category in ('documents','it_setup','training','general')),
  assigned_to text,
  assigned_to_role text,
  due_date date,
  completed boolean not null default false,
  completed_at timestamptz,
  completed_by text,
  priority text check (priority in ('high','medium','low')),
  sort_order int not null default 0
);

-- =========================================================================
-- leave
-- =========================================================================
create table leave_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  leave_type text not null check (leave_type in ('annual','vacation','sick','personal','maternity','paternity','bereavement','unpaid','study')),
  start_date date not null,
  end_date date not null,
  days int not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reason text,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- payroll
-- =========================================================================
create table payroll_records (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  month text not null,
  base_salary numeric(12,2) not null default 0,
  bonus numeric(12,2) not null default 0,
  deductions numeric(12,2) not null default 0,
  gross_pay numeric(12,2) not null default 0,
  net_pay numeric(12,2) not null default 0,
  status text not null default 'pending' check (status in ('pending','processed','paid')),
  created_at timestamptz not null default now()
);

create table payroll_runs (
  id uuid primary key default gen_random_uuid(),
  period text not null,
  department text,
  total_base numeric(14,2) not null default 0,
  total_bonus numeric(14,2) not null default 0,
  total_deductions numeric(14,2) not null default 0,
  total_net numeric(14,2) not null default 0,
  employee_count int not null default 0,
  status text not null default 'draft' check (status in ('draft','pending_approval','approved','rejected','processed')),
  submitted_by text,
  submitted_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create table payroll_approvals (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references payroll_runs(id) on delete cascade,
  approver_name text not null,
  approver_role text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  notes text,
  acted_at timestamptz,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- notifications / fcm
-- =========================================================================
create table notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text,
  type text not null default 'info' check (type in ('info','warning','success','error')),
  source text check (source in ('hire','leave','payroll','branches','system','employees','onboarding','offboard','finance','it_management','benefits','tools')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table fcm_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  token text not null,
  device_type text default 'web',
  created_at timestamptz not null default now(),
  unique (user_id, token)
);

-- =========================================================================
-- RBAC (app_roles / user_role_assignments) — keyed to Supabase auth.users
-- =========================================================================
create table app_roles (
  id bigint generated always as identity primary key,
  name text not null unique,
  description text,
  color text,
  is_admin boolean not null default false,
  allowed_modules text[] not null default array[]::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table user_role_assignments (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role_id bigint references app_roles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

-- =========================================================================
-- hire / recruitment
-- =========================================================================
create table job_postings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  department text,
  branch_id uuid references branches(id) on delete set null,
  description text,
  requirements text[] not null default array[]::text[],
  location text,
  salary_min numeric(12,2),
  salary_max numeric(12,2),
  type text default 'full-time' check (type in ('full-time','part-time','contract','internship')),
  status text not null default 'active' check (status in ('active','interviewing','closed')),
  posted_at timestamptz not null default now(),
  closing_date date
);

create table candidates (
  id uuid primary key default gen_random_uuid(),
  job_posting_id uuid references job_postings(id) on delete set null,
  full_name text not null,
  email text,
  phone text,
  source text,
  stage text not null default 'applied' check (stage in ('applied','screening','interview','offer','hired','rejected')),
  rating int check (rating between 1 and 5),
  notes text,
  applied_at timestamptz not null default now(),
  resume_url text,
  resume_name text,
  linkedin_url text
);

create table interviews (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references candidates(id) on delete cascade,
  interviewer_id uuid references employees(id) on delete set null,
  scheduled_at timestamptz not null,
  duration_minutes int default 30,
  type text default 'video' check (type in ('video','in-person','phone')),
  status text not null default 'scheduled' check (status in ('scheduled','completed')),
  feedback text,
  score numeric(3,2),
  notes text
);

-- =========================================================================
-- offboarding
-- =========================================================================
create table offboarding_requests (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  last_day date,
  reason text,
  status text not null default 'notice_period' check (status in ('notice_period','exit_interview','clearance','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table offboarding_tasks (
  id uuid primary key default gen_random_uuid(),
  offboarding_id uuid not null references offboarding_requests(id) on delete cascade,
  title text not null,
  type text,
  assignee text,
  status text not null default 'pending' check (status in ('pending','completed')),
  due_date date,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- IT
-- =========================================================================
create table it_assets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  asset_tag text,
  type text check (type in ('Laptop','Mobile','Phone','Display','Peripheral','Furniture','Server','Network','Power','Other')),
  employee_id uuid references employees(id) on delete set null,
  branch_id uuid references branches(id) on delete set null,
  status text not null default 'inventory' check (status in ('active','inventory','maintenance','retired')),
  serial_number text,
  created_at timestamptz not null default now(),
  use_for text,
  lifecycle_years integer,
  vendor_supplier text,
  warranty_years integer,
  warranty_from date,
  warranty_to date,
  constraint it_assets_lifecycle_years_check check (lifecycle_years between 0 and 200),
  constraint it_assets_warranty_years_check check (warranty_years between 0 and 100),
  constraint it_assets_warranty_dates_check check (warranty_to >= warranty_from)
);

create table it_tickets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  requester_name text,
  priority text default 'medium' check (priority in ('low','medium','high','critical')),
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  category text check (category in ('Hardware','Software','Network','Access','Account','Other')),
  description text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- =========================================================================
-- finance
-- =========================================================================
create table expense_records (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  branch_id uuid references branches(id) on delete set null,
  amount numeric(12,2) not null,
  date date not null default current_date,
  status text not null default 'pending' check (status in ('pending','approved','paid','rejected')),
  description text,
  submitted_by text,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- benefits
-- =========================================================================
create table benefit_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  provider text,
  type text check (type in ('health','dental','retirement','wellness','commuter','parental')),
  status text not null default 'active' check (status in ('active','inactive')),
  eligible_count int default 0,
  description text,
  coverage_amount numeric(12,2),
  employee_contribution numeric(12,2),
  created_at timestamptz not null default now()
);

create table benefit_enrollments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references benefit_plans(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  status text not null default 'enrolled' check (status in ('active','enrolled','opted_out')),
  created_at timestamptz not null default now()
);

-- =========================================================================
-- announcements
-- =========================================================================
create table announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text,
  category text check (category in ('event','policy','news','benefits','compliance','hr','general')),
  priority text default 'normal' check (priority in ('urgent','high','normal')),
  author_name text,
  author_role text,
  pinned boolean not null default false,
  visible_to text default 'all' check (visible_to in ('all','hq','management')),
  published_at timestamptz not null default now(),
  urgent_alert_hours int not null default 24 check (urgent_alert_hours between 1 and 168),
  view_count int not null default 0,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- attendance
-- =========================================================================
create table attendance_records (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  date date not null default current_date,
  clock_in time,
  clock_out time,
  status text not null default 'present' check (status in ('present','absent','late','half_day','remote','wfh','holiday')),
  late_minutes int default 0,
  hours_worked numeric(5,2),
  notes text,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- audit log
-- =========================================================================
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  module text not null check (module in ('hire','leave','payroll','onboarding','employees','offboard','it','finance','benefits','tools','unity','branches','settings')),
  action text not null check (action in ('created','updated','approved','rejected','deleted','processed')),
  entity_type text,
  entity_id uuid,
  actor_name text,
  actor_role text,
  description text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- disciplinary
-- =========================================================================
create table disciplinary_records (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  type text check (type in ('verbal_warning','written_warning','final_warning','pip','incident','suspension','termination')),
  title text not null,
  description text,
  severity text check (severity in ('low','medium','high','critical')),
  status text not null default 'open' check (status in ('open','in_progress','resolved','escalated','closed')),
  incident_date date,
  follow_up_date date,
  resolved_at timestamptz,
  created_by text,
  witnesses text,
  action_taken text,
  pip_start_date date,
  pip_end_date date,
  pip_goals text,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- documents
-- =========================================================================
create table documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text check (category in ('policy','contract','template','compliance','benefits','training','org')),
  subcategory text,
  description text,
  file_name text,
  file_size_kb int,
  file_type text check (file_type in ('pdf','docx','xlsx','pptx','jpg','png')),
  version text default '1.0',
  status text not null default 'active' check (status in ('active','archived')),
  visibility text default 'all' check (visibility in ('all','hr_only','managers')),
  author_name text,
  tags text[] default array[]::text[],
  download_count int not null default 0,
  is_template boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================================================================
-- performance
-- =========================================================================
create table performance_reviews (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  reviewer_id uuid references employees(id) on delete set null,
  quarter text check (quarter in ('Q1','Q2','Q3','Q4')),
  year int not null,
  overall_score numeric(3,2),
  communication_score numeric(3,2),
  teamwork_score numeric(3,2),
  technical_score numeric(3,2),
  leadership_score numeric(3,2),
  comments text,
  strengths text,
  areas_for_improvement text,
  status text not null default 'draft' check (status in ('draft','submitted')),
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);

create table performance_goals (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  title text not null,
  description text,
  target_date date,
  progress int not null default 0 check (progress between 0 and 100),
  status text not null default 'active' check (status in ('active','completed'))
);

-- =========================================================================
-- training
-- =========================================================================
create table training_courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category text,
  duration_hours numeric(5,2),
  instructor text,
  format text check (format in ('online','in_person','hybrid','self_paced')),
  status text not null default 'active' check (status in ('active','draft','archived')),
  created_at timestamptz not null default now()
);

create table training_enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references training_courses(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  status text not null default 'enrolled' check (status in ('enrolled','in_progress','completed','failed','dropped')),
  progress int not null default 0 check (progress between 0 and 100),
  score numeric(5,2),
  enrolled_at timestamptz not null default now(),
  due_date date,
  completed_at timestamptz,
  certificate_issued boolean not null default false,
  notes text
);

-- =========================================================================
-- shifts
-- =========================================================================
create table shifts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  branch_id uuid references branches(id) on delete set null,
  department text,
  start_time time not null,
  end_time time not null,
  shift_date date not null,
  capacity int default 1,
  color text,
  notes text
);

create table shift_assignments (
  id uuid primary key default gen_random_uuid(),
  shift_id uuid not null references shifts(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled'))
);

-- =========================================================================
-- tools
-- =========================================================================
create table tools (
  id bigint generated always as identity primary key,
  name text not null,
  description text,
  icon text,
  category text check (category in ('Productivity','Documents','Reviews','Finance','Scheduling','Compliance','Feedback','Hiring')),
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now()
);

create table tool_assignments (
  id bigint generated always as identity primary key,
  tool_id bigint not null references tools(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table tool_usages (
  id bigint generated always as identity primary key,
  tool_id bigint not null references tools(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  action text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- unity apps
-- =========================================================================
create table unity_apps (
  id bigint generated always as identity primary key,
  name text not null,
  description text,
  category text check (category in ('Communication','Engineering','Design','Productivity','Sales','HR','Security')),
  icon text,
  color text,
  integration_url text,
  docs_url text,
  status text not null default 'active' check (status in ('active','maintenance')),
  version text,
  vendor text,
  monthly_cost numeric(10,2),
  created_at timestamptz not null default now()
);

create table app_access (
  id bigint generated always as identity primary key,
  app_id bigint not null references unity_apps(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  access_level text default 'user' check (access_level in ('viewer','user','admin')),
  granted_at timestamptz not null default now(),
  granted_by text,
  is_active boolean not null default true
);

create table app_usage_logs (
  id bigint generated always as identity primary key,
  app_id bigint not null references unity_apps(id) on delete cascade,
  employee_id uuid references employees(id) on delete set null,
  action text,
  duration_minutes int,
  logged_at timestamptz not null default now()
);

-- =========================================================================
-- settings
-- =========================================================================
create table system_settings (
  id bigint generated always as identity primary key,
  key text not null unique,
  value text,
  type text,
  updated_at timestamptz not null default now()
);

-- =========================================================================
-- indexes on common FK / filter columns
-- =========================================================================
create index on employees (branch_id);
create index on employees (reports_to);
create index on employees (status);
create index on onboarding_requests (employee_id);
create index on onboarding_documents (onboarding_request_id);
create index on onboarding_checklist_tasks (onboarding_request_id);
create index on leave_requests (employee_id);
create index on payroll_records (employee_id, month);
create index on payroll_approvals (run_id);
create index on job_postings (branch_id);
create index on candidates (job_posting_id);
create index on interviews (candidate_id);
create index on offboarding_tasks (offboarding_id);
create index on it_assets (employee_id);
create index on it_assets (branch_id);
create index on expense_records (branch_id);
create index on benefit_enrollments (plan_id);
create index on benefit_enrollments (employee_id);
create index on attendance_records (employee_id, date);
create index on audit_logs (module, created_at);
create index on disciplinary_records (employee_id);
create index on performance_reviews (employee_id);
create index on performance_goals (employee_id);
create index on training_enrollments (course_id);
create index on training_enrollments (employee_id);
create index on shift_assignments (shift_id);
create index on shift_assignments (employee_id);
create index on tool_assignments (tool_id);
create index on tool_usages (tool_id);
create index on app_access (app_id);
create index on app_usage_logs (app_id);
create index on user_role_assignments (role_id);

-- =========================================================================
-- RLS — internal admin tool: any authenticated user has full access
-- =========================================================================
do $$
declare t text;
begin
  for t in
    select unnest(array[
      'branches','employees','onboarding_requests','onboarding_documents','onboarding_checklist_tasks',
      'leave_requests','payroll_records','payroll_runs','payroll_approvals','notifications','fcm_tokens',
      'app_roles','user_role_assignments','job_postings','candidates','interviews',
      'offboarding_requests','offboarding_tasks','it_assets','it_tickets','expense_records',
      'benefit_plans','benefit_enrollments','announcements','attendance_records','audit_logs',
      'disciplinary_records','documents','performance_reviews','performance_goals',
      'training_courses','training_enrollments','shifts','shift_assignments',
      'tools','tool_assignments','tool_usages','unity_apps','app_access','app_usage_logs','system_settings'
    ])
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "authenticated_full_access" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 002/210  20260714164757_auth_and_realtime
-- -----------------------------------------------------------------------------
-- Allow pre-provisioning user_role_assignments by email before the person
-- has signed up (admin can invite by email; link fills in on first login).
alter table user_role_assignments alter column user_id drop not null;
alter table user_role_assignments drop constraint user_role_assignments_user_id_key;
alter table user_role_assignments drop constraint user_role_assignments_user_id_fkey;
alter table user_role_assignments add constraint user_role_assignments_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;
alter table user_role_assignments add constraint user_role_assignments_email_key unique (email);

-- Enable Realtime on tables the frontend subscribes to via postgres_changes.
alter publication supabase_realtime add table
  notifications, employees, candidates, job_postings, leave_requests,
  payroll_records, payroll_runs, payroll_approvals, onboarding_requests,
  onboarding_documents, onboarding_checklist_tasks, branches, announcements,
  attendance_records, training_enrollments, disciplinary_records, audit_logs;

-- -----------------------------------------------------------------------------
-- 003/210  20260714165355_seed_data
-- -----------------------------------------------------------------------------
-- Seed data: roles/auth linking, branches, employees, and realistic demo
-- data across every module the frontend reads from.

-- =========================================================================
-- RBAC roles + link the 3 demo Supabase Auth accounts created via Admin API
-- =========================================================================
insert into app_roles (name, description, color, is_admin, allowed_modules) values
  ('Super Admin', 'Full access to every module', '#0D7377', true, array['*']),
  ('HR Manager', 'Manages workforce, hiring, and payroll operations', '#7C3AED',
    false, array['dashboard','employees','branches','analytics','onboarding','onboarding-checklist','leave','leave-calendar','hire','offboard','org-chart','performance','attendance','training','disciplinary','shifts','payroll','payroll-approval','benefits','announcements','documents','reports','self-service','notifications']),
  ('Employee', 'Self-service access only', '#059669',
    false, array['dashboard','self-service','leave','leave-calendar','notifications','announcements','training']);

-- Commented out user role assignment inserts

-- =========================================================================
-- Branches (Phnom Penh HQ + 10 branches)
-- =========================================================================
insert into branches (name, location, status, employee_count) values
  ('Phnom Penh HQ', 'Phnom Penh, Cambodia', 'active', 0),
  ('Siem Reap Branch', 'Siem Reap, Cambodia', 'active', 0),
  ('Battambang Branch', 'Battambang, Cambodia', 'active', 0),
  ('Sihanoukville Branch', 'Preah Sihanouk, Cambodia', 'active', 0),
  ('Kampong Cham Branch', 'Kampong Cham, Cambodia', 'active', 0),
  ('Kampot Branch', 'Kampot, Cambodia', 'active', 0),
  ('Kep Branch', 'Kep, Cambodia', 'active', 0),
  ('Kratie Branch', 'Kratie, Cambodia', 'active', 0),
  ('Poipet Branch', 'Banteay Meanchey, Cambodia', 'active', 0),
  ('Pursat Branch', 'Pursat, Cambodia', 'pending', 0),
  ('Takeo Branch', 'Takeo, Cambodia', 'inactive', 0);

-- =========================================================================
-- Employees
-- =========================================================================
do $$
declare
  branch_ids uuid[] := array(select id from branches order by created_at);
  hq_id uuid := branch_ids[1];
  first_names text[] := array['Dara','Sopheak','Vibol','Chenda','Sreymom','Bopha','Rithy','Sokha','Pisey','Vannak',
    'Chantha','Sokunthea','Ratanak','Kunthea','Panha','Sovann','Malis','Vuthy','Sreyneang','Mony',
    'Pheakdey','Reaksmey','Sotheara','Channary','Kimhak','Sreyroth','Bunthoeun','Chanlina','Piseth','Dalin',
    'Veasna','Sreynich','Makara','Kolab','Thida','Sambath','Chanraksmey','Sreypov','Vichet','Sopheaktra'];
  last_names text[] := array['Sok','Chan','Heng','Kim','Meas','Prak','Chea','Long','Nou','Yim',
    'Pich','Vann','Ly','Sar','Suon','Thorn','Kong','Ros','Chhun','Tep','Ouch','Seng','Nhek','Khun','Doung'];
  departments text[] := array['HR','IT','Finance','Sales','Marketing','Operations','Engineering','Customer Service','Legal'];
  roles_by_dept jsonb := '{
    "HR": ["HR Specialist","HR Coordinator","Recruiter","HR Manager"],
    "IT": ["Software Engineer","IT Support Specialist","DevOps Engineer","IT Manager","QA Engineer"],
    "Finance": ["Accountant","Financial Analyst","Finance Manager","Payroll Specialist"],
    "Sales": ["Sales Executive","Account Manager","Sales Manager","Business Development Rep"],
    "Marketing": ["Marketing Specialist","Content Creator","Marketing Manager","SEO Specialist"],
    "Operations": ["Operations Coordinator","Logistics Manager","Operations Manager"],
    "Engineering": ["Backend Engineer","Frontend Engineer","Engineering Manager","Site Reliability Engineer"],
    "Customer Service": ["Customer Support Agent","Customer Success Manager"],
    "Legal": ["Legal Counsel","Compliance Officer"]
  }'::jsonb;
  statuses text[] := array['active','active','active','active','active','active','active','on_leave','onboarding','inactive'];
  dept text;
  role_options text[];
  b_id uuid;
  emp_id uuid;
  i int;
  n_employees int;
  branch_first_emp uuid;
  fname text;
  lname text;
  email_local text;
begin
  -- Executives at HQ
  insert into employees (first_name, last_name, email, phone, role, department, branch_id, status, join_date)
  values
    ('Sokha','Meas','sokha.meas@hrnexus.com','+855 12 111 001','CEO','Executive', hq_id, 'active', '2018-01-15'),
    ('Vibol','Chan','vibol.chan@hrnexus.com','+855 12 111 002','COO','Executive', hq_id, 'active', '2018-03-01'),
    ('Chenda','Sok','chenda.sok@hrnexus.com','+855 12 111 003','CFO','Executive', hq_id, 'active', '2019-02-10'),
    ('Rithy','Heng','rithy.heng@hrnexus.com','+855 12 111 004','CTO','Executive', hq_id, 'active', '2019-06-20');

  foreach b_id in array branch_ids loop
    n_employees := case when b_id = hq_id then 12 else 6 end;
    branch_first_emp := null;
    for i in 1..n_employees loop
      dept := departments[1 + floor(random() * array_length(departments,1))::int];
      role_options := array(select jsonb_array_elements_text(roles_by_dept -> dept));
      fname := first_names[1 + floor(random() * array_length(first_names,1))::int];
      lname := last_names[1 + floor(random() * array_length(last_names,1))::int];
      email_local := lower(fname) || '.' || lower(lname) || floor(random()*900+100)::text;

      insert into employees (first_name, last_name, email, phone, role, department, branch_id, status, join_date, reports_to)
      values (
        fname, lname,
        email_local || '@hrnexus.com',
        '+855 ' || (10 + floor(random()*80))::text || ' ' || (100 + floor(random()*900))::text || ' ' || (100 + floor(random()*900))::text,
        role_options[1 + floor(random() * array_length(role_options,1))::int],
        dept,
        b_id,
        statuses[1 + floor(random() * array_length(statuses,1))::int],
        (current_date - (floor(random()*1500))::int * interval '1 day')::date,
        branch_first_emp
      )
      returning id into emp_id;

      if branch_first_emp is null then
        branch_first_emp := emp_id;
      end if;
    end loop;
  end loop;

  -- branch manager + employee_count
  update branches b set
    manager_id = (select e.id from employees e where e.branch_id = b.id order by e.join_date asc limit 1),
    employee_count = (select count(*) from employees e where e.branch_id = b.id);
end $$;

-- =========================================================================
-- Onboarding (5 newest employees)
-- =========================================================================
do $$
declare
  emp record;
  req_id uuid;
  stages text[] := array['document','it_setup','training','complete'];
  stage_pick text;
begin
  for emp in
    select id, first_name from employees
    where status = 'onboarding'
       or id in (select id from employees order by join_date desc limit 5)
  loop
    stage_pick := stages[1 + floor(random()*4)::int];
    insert into onboarding_requests (employee_id, stage, day_count, status, requested_by)
    values (emp.id, stage_pick, floor(random()*20)::int, case when stage_pick = 'complete' then 'completed' else 'pending' end, 'HR Manager')
    returning id into req_id;

    insert into onboarding_documents (onboarding_request_id, employee_id, document_name, stage, status, uploaded_at)
    values
      (req_id, emp.id, 'ID Card Copy', 'document', 'complete', now() - interval '3 days'),
      (req_id, emp.id, 'Employment Contract', 'document', 'complete', now() - interval '2 days'),
      (req_id, emp.id, 'Bank Account Form', 'document', 'pending', null);

    insert into onboarding_checklist_tasks (onboarding_request_id, task_name, category, assigned_to_role, due_date, completed, priority, sort_order)
    values
      (req_id, 'Collect signed contract', 'documents', 'HR', current_date + 2, true, 'high', 1),
      (req_id, 'Provision laptop & accounts', 'it_setup', 'IT', current_date + 3, false, 'high', 2),
      (req_id, 'Assign onboarding buddy', 'general', 'HR', current_date + 1, true, 'medium', 3),
      (req_id, 'Complete orientation training', 'training', 'Training', current_date + 7, false, 'medium', 4);
  end loop;
end $$;

-- =========================================================================
-- Leave requests
-- =========================================================================
do $$
declare
  emp record;
  leave_types text[] := array['annual','sick','personal','maternity','unpaid'];
  statuses text[] := array['pending','approved','approved','approved','rejected'];
  d int;
  start_d date;
begin
  for emp in select id from employees where status in ('active','on_leave') order by random() limit 45 loop
    d := 1 + floor(random()*8)::int;
    start_d := current_date - (floor(random()*60) - 20)::int * interval '1 day';
    insert into leave_requests (employee_id, leave_type, start_date, end_date, days, status, reason)
    values (
      emp.id,
      leave_types[1 + floor(random()*array_length(leave_types,1))::int],
      start_d, start_d + (d-1) * interval '1 day', d,
      statuses[1 + floor(random()*array_length(statuses,1))::int],
      'Personal matters'
    );
  end loop;
end $$;

-- =========================================================================
-- Payroll
-- =========================================================================
do $$
declare
  emp record;
  base numeric;
  bonus numeric;
  ded numeric;
begin
  for emp in select id, role from employees where status in ('active','on_leave') loop
    base := case
      when emp.role ilike '%CEO%' or emp.role ilike '%CFO%' or emp.role ilike '%COO%' or emp.role ilike '%CTO%' then 3500
      when emp.role ilike '%Manager%' then 1800
      else 900
    end + floor(random()*300);
    bonus := round((base * (random()*0.15))::numeric, 2);
    ded := round((base * 0.08)::numeric, 2);
    insert into payroll_records (employee_id, month, base_salary, bonus, deductions, gross_pay, net_pay, status)
    values (emp.id, '2026-04', base, bonus, ded, base + bonus, base + bonus - ded, 'paid');
    insert into payroll_records (employee_id, month, base_salary, bonus, deductions, gross_pay, net_pay, status)
    values (emp.id, '2026-05', base, bonus, ded, base + bonus, base + bonus - ded, 'processed');
  end loop;
end $$;

with run1 as (
  insert into payroll_runs (period, department, total_base, total_bonus, total_deductions, total_net, employee_count, status, submitted_by, submitted_at)
  select '2026-04', 'All Departments', sum(base_salary), sum(bonus), sum(deductions), sum(net_pay), count(*), 'processed', 'HR Manager', now() - interval '10 days'
  from payroll_records where month = '2026-04'
  returning id
), run2 as (
  insert into payroll_runs (period, department, total_base, total_bonus, total_deductions, total_net, employee_count, status, submitted_by, submitted_at)
  select '2026-05', 'All Departments', sum(base_salary), sum(bonus), sum(deductions), sum(net_pay), count(*), 'pending_approval', 'HR Manager', now() - interval '1 day'
  from payroll_records where month = '2026-05'
  returning id
)
insert into payroll_approvals (run_id, approver_name, approver_role, status, notes, acted_at)
select id, 'Chenda Sok', 'CFO', 'approved', 'Looks good', now() - interval '9 days' from run1
union all
select id, 'Chenda Sok', 'CFO', 'pending', null, null from run2;

-- =========================================================================
-- Notifications
-- =========================================================================
insert into notifications (title, message, type, source, is_read) values
  ('New leave request', 'A new leave request needs your review', 'info', 'leave', false),
  ('Payroll processed', 'April 2026 payroll has been processed', 'success', 'payroll', true),
  ('Onboarding delayed', 'An onboarding task is overdue', 'warning', 'onboarding', false),
  ('New candidate applied', 'A new candidate applied to Software Engineer', 'info', 'hire', false),
  ('IT ticket resolved', 'Ticket #IT-104 has been resolved', 'success', 'it_management', true),
  ('Expense rejected', 'An expense claim was rejected', 'error', 'finance', false),
  ('Branch status updated', 'Pursat Branch is now pending activation', 'info', 'branches', true),
  ('Benefits enrollment open', 'Open enrollment period has started', 'info', 'benefits', false),
  ('New tool assigned', 'You were granted access to Expense Submission', 'success', 'tools', true),
  ('Employee offboarded', 'An offboarding process has completed', 'info', 'employees', false);

-- =========================================================================
-- Hiring
-- =========================================================================
do $$
declare
  b record;
  jp_id uuid;
  cand_id uuid;
  titles text[] := array['Software Engineer','Sales Executive','HR Coordinator','Customer Support Agent','Accountant','Marketing Specialist'];
  cand_names text[] := array['Sreyla Pich','Vantha Ros','Chanra Kong','Meta Suon','Sina Vann','Bora Ly','Kanha Sar','Lida Thorn','Nara Chhun','Sok Tep'];
  sources text[] := array['LinkedIn','Referral','Job Board','Career Site','Recruiter'];
  stages text[] := array['applied','screening','interview','offer','hired','rejected'];
  interviewer uuid;
  k int;
begin
  select id into interviewer from employees where role = 'HR Manager' limit 1;

  for b in select id, name from branches where status = 'active' order by random() limit 6 loop
    insert into job_postings (title, department, branch_id, description, location, salary_min, salary_max, status, closing_date)
    values (
      titles[1 + floor(random()*array_length(titles,1))::int],
      'General', b.id,
      'We are looking for a talented individual to join our team in ' || b.name || '.',
      b.name, 500, 1500,
      (array['active','active','interviewing','closed'])[1 + floor(random()*4)::int],
      current_date + 30
    ) returning id into jp_id;

    for k in 1..(2 + floor(random()*3)::int) loop
      insert into candidates (job_posting_id, full_name, email, phone, source, stage, rating, applied_at)
      values (
        jp_id,
        cand_names[1 + floor(random()*array_length(cand_names,1))::int],
        'candidate' || floor(random()*99999)::text || '@example.com',
        '+855 ' || (10+floor(random()*80))::text || ' ' || (100+floor(random()*900))::text || ' ' || (100+floor(random()*900))::text,
        sources[1 + floor(random()*array_length(sources,1))::int],
        stages[1 + floor(random()*array_length(stages,1))::int],
        1 + floor(random()*5)::int,
        now() - (floor(random()*30))::int * interval '1 day'
      ) returning id into cand_id;

      if random() > 0.4 then
        insert into interviews (candidate_id, interviewer_id, scheduled_at, duration_minutes, type, status, feedback, score)
        values (
          cand_id, interviewer,
          now() + (floor(random()*10) - 5)::int * interval '1 day',
          45,
          (array['video','in-person','phone'])[1 + floor(random()*3)::int],
          (array['scheduled','completed'])[1 + floor(random()*2)::int],
          'Solid communication skills', 3 + floor(random()*2)::int
        );
      end if;
    end loop;
  end loop;
end $$;

-- =========================================================================
-- Offboarding
-- =========================================================================
do $$
declare
  emp record;
  off_id uuid;
begin
  for emp in select id from employees where status = 'inactive' limit 4 loop
    insert into offboarding_requests (employee_id, last_day, reason, status)
    values (emp.id, current_date - floor(random()*15)::int, 'Resignation', (array['notice_period','exit_interview','clearance','completed'])[1+floor(random()*4)::int])
    returning id into off_id;

    insert into offboarding_tasks (offboarding_id, title, type, assignee, status, due_date) values
      (off_id, 'Revoke system access', 'IT', 'IT Team', 'completed', current_date - 5),
      (off_id, 'Return company equipment', 'IT', 'IT Team', 'pending', current_date + 2),
      (off_id, 'Conduct exit interview', 'HR', 'HR Team', 'pending', current_date + 1),
      (off_id, 'Final payroll settlement', 'Finance', 'Payroll', 'pending', current_date + 5);
  end loop;
end $$;

-- =========================================================================
-- IT assets & tickets
-- =========================================================================
do $$
declare
  emp record;
  asset_types text[] := array['Laptop','Mobile','Display','Peripheral'];
begin
  for emp in select id, branch_id from employees where status = 'active' order by random() limit 40 loop
    insert into it_assets (name, asset_tag, type, employee_id, branch_id, status, serial_number)
    values (
      (array['Dell Latitude 5440','MacBook Pro 14"','Lenovo ThinkPad T14','iPhone 13','Samsung Galaxy S22','Dell 24" Monitor','Logitech MX Keys'])[1+floor(random()*7)::int],
      'AST-' || lpad((1000 + floor(random()*9000))::text, 4, '0'),
      asset_types[1+floor(random()*array_length(asset_types,1))::int],
      emp.id, emp.branch_id, 'active',
      upper(substr(md5(random()::text), 1, 10))
    );
  end loop;

  insert into it_assets (name, asset_tag, type, status, serial_number)
  select 'Spare Laptop ' || g, 'AST-SP' || g, 'Laptop', 'inventory', upper(substr(md5(random()::text),1,10))
  from generate_series(1,5) g;
end $$;

insert into it_tickets (title, requester_name, priority, status, category, description, created_at, resolved_at)
select
  (array['Laptop won''t boot','VPN connection issue','Need software license','Password reset request','Printer not working','Email sync issue','Slow internet speed','New employee equipment setup'])[1+floor(random()*8)::int],
  (array['Sokha Meas','Vibol Chan','Dara Sok','Sopheak Chan','Rithy Heng'])[1+floor(random()*5)::int],
  (array['low','medium','high','critical'])[1+floor(random()*4)::int],
  st.status,
  (array['Hardware','Software','Network','Access','Account'])[1+floor(random()*5)::int],
  'Reported via helpdesk portal',
  now() - (floor(random()*20))::int * interval '1 day',
  case when st.status in ('resolved','closed') then now() - (floor(random()*5))::int * interval '1 day' else null end
from generate_series(1,18) g, lateral (select (array['open','in_progress','resolved','closed'])[1+floor(random()*4)::int] as status) st;

-- =========================================================================
-- Finance / expenses
-- =========================================================================
insert into expense_records (category, branch_id, amount, date, status, description, submitted_by)
select
  (array['Office Rent','IT Equipment','Travel','Training','Marketing','Utilities','Software','Catering','Office Supplies','Legal'])[1+floor(random()*10)::int],
  b.id,
  round((100 + random()*4000)::numeric, 2),
  current_date - (floor(random()*90))::int,
  (array['pending','approved','paid','rejected'])[1+floor(random()*4)::int],
  'Recurring operational expense',
  'Finance Team'
from generate_series(1,35) g
join lateral (select id from branches order by random() limit 1) b on true;

-- =========================================================================
-- Benefits
-- =========================================================================
insert into benefit_plans (name, provider, type, status, eligible_count, description, coverage_amount, employee_contribution) values
  ('Premium Health Plan', 'Forte Insurance', 'health', 'active', 0, 'Comprehensive medical, dental, and vision coverage', 5000, 25),
  ('Standard Health Plan', 'Forte Insurance', 'health', 'active', 0, 'Basic medical coverage', 2500, 10),
  ('Dental Care Plus', 'Smile Assurance', 'dental', 'active', 0, 'Full dental coverage including orthodontics', 1500, 8),
  ('Retirement Savings Plan', 'Cambodia Provident Fund', 'retirement', 'active', 0, 'Employer-matched retirement savings', 0, 5),
  ('Wellness Program', 'FitLife Cambodia', 'wellness', 'active', 0, 'Gym membership and wellness stipend', 300, 0),
  ('Commuter Benefits', 'CityMove', 'commuter', 'active', 0, 'Monthly transportation allowance', 100, 0);

insert into benefit_enrollments (plan_id, employee_id, status)
select p.id, e.id, (array['active','enrolled','opted_out'])[1+floor(random()*3)::int]
from employees e
join lateral (select id from benefit_plans order by random() limit (1 + floor(random()*2)::int)) p on true
where e.status = 'active' and random() > 0.3;

update benefit_plans p set eligible_count = (select count(*) from benefit_enrollments be where be.plan_id = p.id);

-- =========================================================================
-- Announcements
-- =========================================================================
insert into announcements (title, content, category, priority, author_name, author_role, pinned, visible_to, view_count, published_at) values
  ('Khmer New Year Holiday Schedule', 'Office will be closed April 14-16 for Khmer New Year celebrations.', 'event', 'high', 'Sokha Meas', 'CEO', true, 'all', 340, now() - interval '20 days'),
  ('Updated Remote Work Policy', 'Please review the updated hybrid work policy effective next month.', 'policy', 'urgent', 'Vibol Chan', 'COO', true, 'all', 512, now() - interval '15 days'),
  ('Q2 All-Hands Meeting', 'Join us for the quarterly all-hands meeting on the 20th.', 'news', 'normal', 'HR Manager', 'HR Manager', false, 'all', 210, now() - interval '10 days'),
  ('Open Enrollment for Benefits', 'Benefits open enrollment period begins next week.', 'benefits', 'high', 'HR Manager', 'HR Manager', false, 'all', 180, now() - interval '8 days'),
  ('Data Security Training Required', 'All staff must complete the annual security compliance training.', 'compliance', 'urgent', 'Rithy Heng', 'CTO', true, 'all', 290, now() - interval '5 days'),
  ('Welcome New Hires', 'Please welcome our newest team members across all branches.', 'hr', 'normal', 'HR Manager', 'HR Manager', false, 'all', 95, now() - interval '3 days'),
  ('Branch Manager Meeting Notes', 'Notes from the monthly branch managers sync are now available.', 'general', 'normal', 'Vibol Chan', 'COO', false, 'management', 60, now() - interval '2 days'),
  ('New Payroll Cycle Dates', 'Payroll processing dates have shifted to the 28th of each month.', 'policy', 'high', 'Chenda Sok', 'CFO', false, 'all', 145, now() - interval '1 days');

-- =========================================================================
-- Attendance (last 7 days for active employees)
-- =========================================================================
insert into attendance_records (employee_id, date, clock_in, clock_out, status, late_minutes, hours_worked)
select
  e.id,
  d::date,
  case when st = 'absent' then null else ('08:' || lpad(floor(random()*30)::text,2,'0') || ':00')::time end,
  case when st = 'absent' then null else ('17:' || lpad(floor(random()*30)::text,2,'0') || ':00')::time end,
  st,
  case when st = 'late' then 10 + floor(random()*30)::int else 0 end,
  case when st = 'absent' then null else round((7.5 + random())::numeric, 2) end
from employees e
cross join generate_series(current_date - 6, current_date, interval '1 day') d
join lateral (select (array['present','present','present','present','late','remote','absent'])[1+floor(random()*7)::int] as st) s on true
where e.status = 'active' and extract(dow from d) not in (0,6);

-- =========================================================================
-- Disciplinary records
-- =========================================================================
insert into disciplinary_records (employee_id, type, title, description, severity, status, incident_date, created_by)
select
  e.id,
  (array['verbal_warning','written_warning','final_warning','incident'])[1+floor(random()*4)::int],
  (array['Repeated tardiness','Policy violation','Unprofessional conduct','Missed deadline'])[1+floor(random()*4)::int],
  'Documented per HR policy after review.',
  (array['low','medium','high'])[1+floor(random()*3)::int],
  (array['open','in_progress','resolved','closed'])[1+floor(random()*4)::int],
  current_date - floor(random()*60)::int,
  'HR Manager'
from employees e order by random() limit 8;

-- =========================================================================
-- Documents
-- =========================================================================
insert into documents (title, category, description, file_name, file_size_kb, file_type, version, status, visibility, author_name, tags, download_count, is_template) values
  ('Employee Handbook 2026', 'policy', 'Company-wide policies and code of conduct', 'employee-handbook-2026.pdf', 2450, 'pdf', '3.1', 'active', 'all', 'HR Manager', array['handbook','policy'], 412, false),
  ('Standard Employment Contract', 'contract', 'Template for new hire contracts', 'employment-contract-template.docx', 85, 'docx', '2.0', 'active', 'hr_only', 'Legal Counsel', array['contract','template'], 88, true),
  ('Leave Request Form', 'template', 'Standard leave request template', 'leave-request-form.pdf', 45, 'pdf', '1.2', 'active', 'all', 'HR Manager', array['leave','template'], 260, true),
  ('Data Protection Compliance Guide', 'compliance', 'Guidelines for handling employee data', 'data-protection-guide.pdf', 610, 'pdf', '1.0', 'active', 'managers', 'Compliance Officer', array['compliance','privacy'], 74, false),
  ('Benefits Summary Booklet', 'benefits', 'Overview of all benefit plans', 'benefits-summary.pdf', 320, 'pdf', '2.3', 'active', 'all', 'HR Manager', array['benefits'], 198, false),
  ('New Hire Training Roadmap', 'training', 'Structured 30-60-90 day onboarding plan', 'training-roadmap.pptx', 540, 'pptx', '1.0', 'active', 'all', 'Training Team', array['training','onboarding'], 130, true),
  ('Org Chart Q2 2026', 'org', 'Current organizational structure', 'org-chart-q2-2026.png', 210, 'png', '1.0', 'active', 'all', 'HR Manager', array['orgchart'], 96, false),
  ('Expense Reimbursement Policy', 'policy', 'Rules and limits for expense claims', 'expense-policy.pdf', 150, 'pdf', '1.4', 'active', 'all', 'Finance Manager', array['finance','policy'], 220, false);

-- =========================================================================
-- Performance
-- =========================================================================
do $$
declare
  emp record;
  reviewer_id uuid;
begin
  select id into reviewer_id from employees where role = 'HR Manager' limit 1;
  for emp in select id from employees where status = 'active' order by random() limit 30 loop
    insert into performance_reviews (employee_id, reviewer_id, quarter, year, overall_score, communication_score, teamwork_score, technical_score, leadership_score, status, submitted_at)
    values (
      emp.id, reviewer_id,
      (array['Q1','Q2'])[1+floor(random()*2)::int], 2026,
      round((3 + random()*2)::numeric,2), round((3+random()*2)::numeric,2), round((3+random()*2)::numeric,2), round((3+random()*2)::numeric,2), round((3+random()*2)::numeric,2),
      'submitted', now() - (floor(random()*40))::int * interval '1 day'
    );
    insert into performance_goals (employee_id, title, description, target_date, progress, status)
    values (
      emp.id,
      (array['Improve client response time','Complete certification course','Lead a cross-team project','Reduce processing errors'])[1+floor(random()*4)::int],
      'Quarterly individual development goal.',
      current_date + (30 + floor(random()*60))::int,
      floor(random()*100)::int,
      (array['active','completed'])[1+floor(random()*2)::int]
    );
  end loop;
end $$;

-- =========================================================================
-- Training
-- =========================================================================
insert into training_courses (title, description, category, duration_hours, instructor, format, status) values
  ('Workplace Safety Fundamentals', 'Core safety practices for all staff', 'Compliance', 2, 'External Trainer', 'online', 'active'),
  ('Leadership Essentials', 'Foundational leadership skills for new managers', 'Leadership', 8, 'Vibol Chan', 'in_person', 'active'),
  ('Data Privacy & Security', 'Annual mandatory security awareness training', 'Compliance', 1.5, 'IT Manager', 'online', 'active'),
  ('Customer Service Excellence', 'Best practices for customer-facing roles', 'General', 4, 'External Trainer', 'hybrid', 'active'),
  ('Advanced Excel for Finance', 'Financial modeling and reporting techniques', 'Finance', 6, 'Chenda Sok', 'self_paced', 'active'),
  ('Effective Communication', 'Communication skills for cross-functional teams', 'General', 3, 'HR Manager', 'online', 'active');

insert into training_enrollments (course_id, employee_id, status, progress, enrolled_at, certificate_issued)
select
  c.id, e.id,
  st.status,
  case when st.status = 'completed' then 100 when st.status = 'dropped' then floor(random()*40)::int else floor(random()*90)::int end,
  now() - (floor(random()*60))::int * interval '1 day',
  st.status = 'completed'
from employees e
join lateral (select id from training_courses order by random() limit (1+floor(random()*2)::int)) c on true
join lateral (select (array['enrolled','in_progress','completed','completed','dropped'])[1+floor(random()*5)::int] as status) st on true
where e.status = 'active' and random() > 0.35;

-- =========================================================================
-- Shifts
-- =========================================================================
do $$
declare
  b record;
  shift_id uuid;
  d date;
begin
  for b in select id, name from branches where status = 'active' loop
    for d in select generate_series(current_date, current_date + 6, interval '1 day')::date loop
      insert into shifts (name, branch_id, department, start_time, end_time, shift_date, capacity, color)
      values ('Day Shift', b.id, 'Operations', '08:00', '17:00', d, 4, '#0D7377')
      returning id into shift_id;

      insert into shift_assignments (shift_id, employee_id, status)
      select shift_id, id, 'scheduled' from employees where branch_id = b.id and status = 'active' order by random() limit 2;
    end loop;
  end loop;
end $$;

-- =========================================================================
-- Tools (internal HR utilities)
-- =========================================================================
insert into tools (name, description, icon, category, status) values
  ('Time Tracker', 'Track daily working hours and attendance', 'ri-time-line', 'Productivity', 'active'),
  ('Document Generator', 'Generate contracts and HR letters automatically', 'ri-file-text-line', 'Documents', 'active'),
  ('Performance Review Builder', 'Create and manage performance review cycles', 'ri-star-line', 'Reviews', 'active'),
  ('Expense Submission', 'Submit and track reimbursement claims', 'ri-wallet-3-line', 'Finance', 'active'),
  ('Shift Scheduler', 'Plan and assign employee shifts', 'ri-calendar-schedule-line', 'Scheduling', 'active'),
  ('Compliance Auditor', 'Run internal compliance checklists', 'ri-shield-check-line', 'Compliance', 'active'),
  ('Feedback Survey Tool', 'Send and collect employee feedback surveys', 'ri-survey-line', 'Feedback', 'active'),
  ('Employee Referral Portal', 'Submit and track employee referrals', 'ri-user-add-line', 'Hiring', 'active');

insert into tool_assignments (tool_id, employee_id, assigned_at)
select t.id, e.id, now() - (floor(random()*60))::int * interval '1 day'
from employees e
join lateral (select id from tools order by random() limit (1+floor(random()*3)::int)) t on true
where e.status = 'active' and random() > 0.3;

insert into tool_usages (tool_id, employee_id, action, created_at)
select ta.tool_id, ta.employee_id,
  (select action from (values
    (1,'track_hours'),(2,'generate_doc'),(3,'create_review'),(4,'submit_expense'),
    (5,'create_schedule'),(6,'run_audit'),(7,'create_survey'),(8,'submit_referral')
  ) as m(tool_id, action) where m.tool_id = ta.tool_id),
  now() - (floor(random()*30))::int * interval '1 day'
from tool_assignments ta, generate_series(1, 2);

-- =========================================================================
-- Unity Apps (external SaaS integrations)
-- =========================================================================
insert into unity_apps (name, description, category, icon, color, status, version, vendor, monthly_cost) values
  ('Slack', 'Team messaging and collaboration', 'Communication', 'ri-slack-line', '#4A154B', 'active', '4.35', 'Salesforce', 8),
  ('GitHub', 'Source control and code collaboration', 'Engineering', 'ri-github-line', '#181717', 'active', 'Enterprise', 'Microsoft', 21),
  ('Figma', 'Collaborative design and prototyping', 'Design', 'ri-pencil-ruler-2-line', '#F24E1E', 'active', '116.0', 'Figma Inc.', 15),
  ('Notion', 'Docs, wikis, and project tracking', 'Productivity', 'ri-file-list-3-line', '#000000', 'active', '2.0', 'Notion Labs', 10),
  ('Salesforce', 'CRM and sales pipeline management', 'Sales', 'ri-line-chart-line', '#00A1E0', 'active', 'Summer 26', 'Salesforce', 150);

insert into unity_apps (name, description, category, icon, color, status, version, vendor, monthly_cost) values
  ('BambooHR', 'HR records and org management', 'HR', 'ri-team-line', '#98CD00', 'active', '3.4', 'BambooHR', 12),
  ('Okta', 'Identity and access management', 'Security', 'ri-shield-keyhole-line', '#007DC1', 'active', '2024.1', 'Okta Inc.', 9),
  ('Jira', 'Issue tracking and sprint planning', 'Engineering', 'ri-git-branch-line', '#0052CC', 'maintenance', '9.12', 'Atlassian', 14);

insert into app_access (app_id, employee_id, access_level, granted_at, granted_by, is_active)
select a.id, e.id, (array['viewer','user','user','admin'])[1+floor(random()*4)::int], now() - (floor(random()*90))::int * interval '1 day', 'IT Manager', true
from employees e
join lateral (select id from unity_apps order by random() limit (1+floor(random()*3)::int)) a on true
where e.status = 'active' and random() > 0.25;

insert into app_usage_logs (app_id, employee_id, action, duration_minutes, logged_at)
select aa.app_id, aa.employee_id,
  (array['message_sent','file_shared','pull_request','code_review','comment_added','meeting_hosted','issue_updated','ticket_created'])[1+floor(random()*8)::int],
  5 + floor(random()*55)::int,
  now() - (floor(random()*20))::int * interval '1 day'
from app_access aa, generate_series(1,3);

-- =========================================================================
-- Audit log
-- =========================================================================
insert into audit_logs (module, action, entity_type, actor_name, actor_role, description, created_at)
select
  m.module, m.action, m.entity_type, actors.name, actors.role,
  m.description,
  now() - (floor(random()*30))::int * interval '1 day'
from (values
  ('hire','created','job_posting','New job posting created for Software Engineer'),
  ('leave','approved','leave_request','Leave request approved'),
  ('payroll','processed','payroll_run','April 2026 payroll processed'),
  ('onboarding','created','onboarding_request','New onboarding request started'),
  ('employees','updated','employee','Employee profile updated'),
  ('offboard','created','offboarding_request','Offboarding process initiated'),
  ('it','updated','it_ticket','IT ticket status changed'),
  ('finance','approved','expense_record','Expense claim approved'),
  ('benefits','created','benefit_enrollment','New benefit enrollment submitted'),
  ('tools','updated','tool_assignment','Tool access granted'),
  ('unity','created','app_access','App access granted'),
  ('branches','updated','branch','Branch details updated'),
  ('settings','updated','system_settings','System setting changed'),
  ('hire','approved','candidate','Candidate moved to offer stage'),
  ('leave','rejected','leave_request','Leave request rejected'),
  ('payroll','approved','payroll_run','Payroll run approved by finance'),
  ('onboarding','processed','onboarding_checklist_tasks','Onboarding checklist task completed'),
  ('employees','created','employee','New employee record created'),
  ('offboard','processed','offboarding_tasks','Offboarding task completed'),
  ('it','created','it_asset','New IT asset registered'),
  ('finance','created','expense_record','New expense submitted'),
  ('benefits','updated','benefit_plan','Benefit plan details updated'),
  ('tools','created','tool_usage','Tool usage logged'),
  ('unity','updated','app_usage_logs','App usage recorded'),
  ('branches','created','branch','New branch registered')
) as m(module, action, entity_type, description)
join lateral (
  select name, role from (values
    ('HR Manager','HR Manager'), ('Sokha Meas','CEO'), ('Vibol Chan','COO'), ('Chenda Sok','CFO'), ('Rithy Heng','CTO')
  ) as a(name, role) order by random() limit 1
) actors on true;

-- =========================================================================
-- System settings
-- =========================================================================
insert into system_settings (key, value, type) values
  ('company_name', 'HR Nexus Cambodia', 'text'),
  ('default_currency', 'USD', 'text'),
  ('timezone', 'Asia/Phnom_Penh', 'text'),
  ('fiscal_year_start', 'January', 'text'),
  ('week_start_day', 'Monday', 'text'),
  ('default_work_hours', '8', 'number'),
  ('overtime_threshold', '40', 'number'),
  ('leave_approval_required', 'true', 'boolean'),
  ('auto_payroll_reminder', 'true', 'boolean'),
  ('notification_email_new_leave', 'true', 'boolean'),
  ('notification_push_new_leave', 'true', 'boolean'),
  ('notification_email_payroll', 'true', 'boolean'),
  ('notification_push_payroll', 'false', 'boolean'),
  ('notification_email_onboarding', 'true', 'boolean'),
  ('notification_push_onboarding', 'true', 'boolean'),
  ('notification_email_security', 'true', 'boolean'),
  ('notification_push_security', 'true', 'boolean'),
  ('notification_email_weekly', 'false', 'boolean'),
  ('notification_push_weekly', 'false', 'boolean');

-- -----------------------------------------------------------------------------
-- 004/210  20260715095214_fix_branch_manager
-- -----------------------------------------------------------------------------
-- The frontend only ever reads/writes branches.manager_name (plain text),
-- never a manager_id relationship. The manager_id FK added in the initial
-- migration created a second employees<->branches relationship alongside
-- employees.branch_id, which made PostgREST refuse to auto-resolve any
-- `employees(..., branches(name))` embed (PGRST201: ambiguous relationship).
-- Drop it and backfill manager_name from the data manager_id had captured.

update branches b
set manager_name = trim(e.first_name || ' ' || e.last_name)
from employees e
where e.id = b.manager_id;

alter table branches drop column manager_id;

-- -----------------------------------------------------------------------------
-- 005/210  20260715145314_seed_current_month_payroll
-- -----------------------------------------------------------------------------
-- The dashboard and payroll pages now query payroll_records for the
-- current calendar month dynamically (previously hardcoded to '2026-05').
-- Backfill payroll for the current month so those views aren't empty.

do $$
declare
  emp record;
  base numeric;
  bonus numeric;
  ded numeric;
  this_month text := to_char(current_date, 'YYYY-MM');
begin
  if exists (select 1 from payroll_records where month = this_month) then
    return;
  end if;

  for emp in select id, role from employees where status in ('active','on_leave') loop
    base := case
      when emp.role ilike '%CEO%' or emp.role ilike '%CFO%' or emp.role ilike '%COO%' or emp.role ilike '%CTO%' then 3500
      when emp.role ilike '%Manager%' then 1800
      else 900
    end + floor(random()*300);
    bonus := round((base * (random()*0.15))::numeric, 2);
    ded := round((base * 0.08)::numeric, 2);
    insert into payroll_records (employee_id, month, base_salary, bonus, deductions, gross_pay, net_pay, status)
    values (emp.id, this_month, base, bonus, ded, base + bonus, base + bonus - ded, 'processed');
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 006/210  20260728041336_add_staff_role
-- -----------------------------------------------------------------------------
-- Add a 4th demo role/account: general "Staff" self-service access, alongside
-- the existing Super Admin / HR Manager / Employee accounts created via Admin API.

insert into app_roles (name, description, color, is_admin, allowed_modules) values
  ('Staff', 'General staff self-service access', '#F59E0B', false,
    array['dashboard','self-service','leave','leave-calendar','attendance','documents','notifications','announcements','training'])
  on conflict (name) do nothing;

do $$
begin
  insert into user_role_assignments (user_id, email, display_name, role_id)
  select '55d667aa-7944-4007-880f-93f10da7cd69'::uuid, 'staff@hrnexus.com', 'Demo Staff', id from app_roles where name = 'Staff';
exception when others then null;
end $$;

-- -----------------------------------------------------------------------------
-- 007/210  20260728050000_lock_down_rbac_tables
-- -----------------------------------------------------------------------------
-- Lock down role/permission management to Super Admins only.
--
-- Previously app_roles and user_role_assignments used the same blanket
-- "authenticated_full_access" policy as every other table (USING (true)
-- WITH CHECK (true)), meaning any signed-in user could grant themselves
-- Super Admin directly via the Supabase client, bypassing the Admin Portal
-- UI entirely. This replaces that with real enforcement:
--   - app_roles: readable by any authenticated user (needed for client-side
--     permission checks), writable only by Super Admins.
--   - user_role_assignments: a user can read only their own row (or all
--     rows if they're a Super Admin); writes are Super Admin only.
--   - first-login self-linking (matching a pre-provisioned row by email to
--     the new auth user id) goes through a SECURITY DEFINER RPC instead of
--     a client-side UPDATE, so it can't be abused to also change role_id.

create or replace function public.is_super_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (
      select ar.is_admin
      from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
    ),
    false
  );
$$;

create or replace function public.link_my_role_assignment()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update user_role_assignments
  set user_id = auth.uid(), updated_at = now()
  where email = auth.jwt() ->> 'email'
    and user_id is null;
end;
$$;

grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.link_my_role_assignment() to authenticated;

drop policy if exists "authenticated_full_access" on app_roles;
create policy "app_roles_select" on app_roles for select to authenticated using (true);
create policy "app_roles_admin_insert" on app_roles for insert to authenticated with check (public.is_super_admin());
create policy "app_roles_admin_update" on app_roles for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy "app_roles_admin_delete" on app_roles for delete to authenticated using (public.is_super_admin());

drop policy if exists "authenticated_full_access" on user_role_assignments;
create policy "ura_select_own_or_admin" on user_role_assignments for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());
create policy "ura_admin_insert" on user_role_assignments for insert to authenticated with check (public.is_super_admin());
create policy "ura_admin_update" on user_role_assignments for update to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
create policy "ura_admin_delete" on user_role_assignments for delete to authenticated using (public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 008/210  20260729044000_add_org_hierarchy_roles
-- -----------------------------------------------------------------------------
-- Add the full org hierarchy above/around the existing roles: Chairman and
-- CEO (executive oversight), Admin Manager (ops/IT admin), Department
-- Manager (team-level HR ops), and HR Staff (day-to-day HR operations).
-- Auth accounts were created via Admin API, matching the pattern used for
-- the original 3 demo accounts and the later "Staff" role.

insert into app_roles (name, description, color, is_admin, allowed_modules) values
  ('Chairman', 'Board-level strategic oversight', '#1E293B', false,
    array['dashboard','analytics','reports','org-chart','branches','finance','payroll-approval','audit-log','announcements','notifications']),
  ('CEO', 'Full operational oversight across the company', '#DC2626', false,
    array['dashboard','employees','branches','analytics','onboarding','onboarding-checklist','leave','leave-calendar','hire','offboard','org-chart','performance','attendance','training','disciplinary','shifts','payroll','payroll-approval','finance','it-management','benefits','tools','announcements','documents','reports','audit-log','self-service','notifications','unity-apps']),
  ('Admin Manager', 'Operations and IT systems administration', '#2563EB', false,
    array['dashboard','branches','it-management','tools','unity-apps','settings','documents','announcements','notifications','audit-log']),
  ('Department Manager', 'Manages team workforce, leave, and performance', '#DB2777', false,
    array['dashboard','employees','analytics','onboarding','leave','leave-calendar','performance','attendance','training','disciplinary','shifts','benefits','announcements','documents','reports','self-service','notifications','org-chart']),
  ('HR Staff', 'Day-to-day HR operations: onboarding, leave, hiring', '#0369A1', false,
    array['dashboard','employees','onboarding','onboarding-checklist','leave','leave-calendar','hire','offboard','org-chart','performance','attendance','training','disciplinary','shifts','benefits','announcements','documents','self-service','notifications','reports']);

insert into user_role_assignments (user_id, email, display_name, role_id)
select '8132c429-2697-4750-8794-06a045991865'::uuid, 'chairman@hrnexus.com', 'Chairman', id from app_roles where name = 'Chairman';
insert into user_role_assignments (user_id, email, display_name, role_id)
select '8c276c82-f41e-4d7d-897a-857a2dbf70b6'::uuid, 'ceo@hrnexus.com', 'CEO', id from app_roles where name = 'CEO';
insert into user_role_assignments (user_id, email, display_name, role_id)
select 'c04a0870-6535-4240-978e-b416ef3e902d'::uuid, 'adminmanager@hrnexus.com', 'Admin Manager', id from app_roles where name = 'Admin Manager';
insert into user_role_assignments (user_id, email, display_name, role_id)
select '2d35c5ae-4c91-42fd-9ece-d7da0bc306c2'::uuid, 'deptmanager@hrnexus.com', 'Department Manager', id from app_roles where name = 'Department Manager';
insert into user_role_assignments (user_id, email, display_name, role_id)
select 'b994d35b-435a-489c-b606-c595da825770'::uuid, 'hrstaff@hrnexus.com', 'HR Staff', id from app_roles where name = 'HR Staff';

-- -----------------------------------------------------------------------------
-- 009/210  20260729060000_avatar_storage_policies
-- -----------------------------------------------------------------------------
-- Avatar uploads for the new "My Profile" page. The "avatars" storage
-- bucket itself is created via the Storage API (not plain SQL), so this
-- migration only adds the RLS policies on storage.objects: anyone can view
-- an avatar (they're public profile pictures), but a user may only
-- upload/replace/delete files under their own `{auth.uid()}/...` path.

create policy "avatars_public_read"
on storage.objects for select
to public
using (bucket_id = 'avatars');

create policy "avatars_own_insert"
on storage.objects for insert
to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars_own_update"
on storage.objects for update
to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars_own_delete"
on storage.objects for delete
to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- -----------------------------------------------------------------------------
-- 010/210  20260729070000_link_demo_accounts_to_employees
-- -----------------------------------------------------------------------------
-- Give each of the 9 demo login accounts a matching `employees` row so the
-- Profile page's "Job Details" section (job title, department, branch,
-- status, tenure, reports-to) has something to show out of the box. Without
-- this, only real deployments (where login email == HR employee email)
-- would ever see that section populated.

do $$
declare
  hq_id uuid := (select id from branches order by created_at limit 1);
  chairman_id uuid;
  ceo_id uuid;
  hr_manager_id uuid;
  dept_manager_id uuid;
begin
  insert into employees (first_name, last_name, email, role, department, branch_id, status, join_date)
  values ('Sovan', 'Ly', 'admin@hrnexus.com', 'System Administrator', 'IT', hq_id, 'active', '2022-01-10');

  insert into employees (first_name, last_name, email, role, department, branch_id, status, join_date)
  values ('Bunroeun', 'Prak', 'chairman@hrnexus.com', 'Chairman', 'Executive', hq_id, 'active', '2020-01-01')
  returning id into chairman_id;

  insert into employees (first_name, last_name, email, role, department, branch_id, status, join_date, reports_to)
  values ('Dara', 'Kim', 'ceo@hrnexus.com', 'Chief Executive Officer', 'Executive', hq_id, 'active', '2020-06-01', chairman_id)
  returning id into ceo_id;

  insert into employees (first_name, last_name, email, role, department, branch_id, status, join_date, reports_to)
  values ('Vuthy', 'Chhun', 'adminmanager@hrnexus.com', 'Admin Manager', 'IT', hq_id, 'active', '2021-09-12', ceo_id);

  insert into employees (first_name, last_name, email, role, department, branch_id, status, join_date, reports_to)
  values ('Sreymom', 'Nou', 'deptmanager@hrnexus.com', 'Department Manager', 'Operations', hq_id, 'active', '2021-11-03', ceo_id)
  returning id into dept_manager_id;

  insert into employees (first_name, last_name, email, role, department, branch_id, status, join_date, reports_to)
  values ('Kunthea', 'Sar', 'manager@hrnexus.com', 'HR Manager', 'HR', hq_id, 'active', '2022-02-14', ceo_id)
  returning id into hr_manager_id;

  insert into employees (first_name, last_name, email, role, department, branch_id, status, join_date, reports_to)
  values ('Pisey', 'Thorn', 'hrstaff@hrnexus.com', 'HR Staff', 'HR', hq_id, 'active', '2023-04-01', hr_manager_id);

  insert into employees (first_name, last_name, email, role, department, branch_id, status, join_date, reports_to)
  values ('Vannak', 'Ros', 'employee@hrnexus.com', 'Demo Employee', 'Operations', hq_id, 'active', '2023-07-18', dept_manager_id);

  insert into employees (first_name, last_name, email, role, department, branch_id, status, join_date, reports_to)
  values ('Chanlina', 'Seng', 'staff@hrnexus.com', 'General Staff', 'Operations', hq_id, 'active', '2023-09-05', dept_manager_id);
end $$;

-- -----------------------------------------------------------------------------
-- 011/210  20260729071500_add_demo_employee_phones
-- -----------------------------------------------------------------------------
-- Backfill phone numbers for the 9 demo-account employee records added in
-- 20260729070000_link_demo_accounts_to_employees.sql, so the Profile page's
-- Phone Number field shows a real value instead of an empty placeholder.

update employees set phone = case email
  when 'admin@hrnexus.com' then '+855 12 345 001'
  when 'chairman@hrnexus.com' then '+855 12 345 002'
  when 'ceo@hrnexus.com' then '+855 12 345 003'
  when 'adminmanager@hrnexus.com' then '+855 12 345 004'
  when 'deptmanager@hrnexus.com' then '+855 12 345 005'
  when 'manager@hrnexus.com' then '+855 12 345 006'
  when 'hrstaff@hrnexus.com' then '+855 12 345 007'
  when 'employee@hrnexus.com' then '+855 12 345 008'
  when 'staff@hrnexus.com' then '+855 12 345 009'
end
where email in (
  'admin@hrnexus.com','chairman@hrnexus.com','ceo@hrnexus.com','adminmanager@hrnexus.com',
  'deptmanager@hrnexus.com','manager@hrnexus.com','hrstaff@hrnexus.com','employee@hrnexus.com','staff@hrnexus.com'
);

-- -----------------------------------------------------------------------------
-- 012/210  20260729080000_branch_geofence
-- -----------------------------------------------------------------------------
-- Geofenced attendance check-in: employees must be within a configurable
-- radius (default 100m) of their branch's coordinates to clock in from the
-- self-service portal. `location` stays as the free-text display string;
-- these new columns are the actual geofence center + radius.

alter table branches add column if not exists latitude numeric(9,6);
alter table branches add column if not exists longitude numeric(9,6);
alter table branches add column if not exists geofence_radius_m int not null default 100;

update branches set latitude = 11.556400, longitude = 104.928200 where name = 'Phnom Penh HQ';
update branches set latitude = 13.367100, longitude = 103.844800 where name = 'Siem Reap Branch';
update branches set latitude = 13.095700, longitude = 103.202200 where name = 'Battambang Branch';
update branches set latitude = 10.610400, longitude = 103.528200 where name = 'Sihanoukville Branch';
update branches set latitude = 12.000000, longitude = 105.450000 where name = 'Kampong Cham Branch';
update branches set latitude = 10.610400, longitude = 104.181000 where name = 'Kampot Branch';
update branches set latitude = 10.479000, longitude = 104.318800 where name = 'Kep Branch';
update branches set latitude = 12.488100, longitude = 106.019000 where name = 'Kratie Branch';
update branches set latitude = 13.659100, longitude = 102.565800 where name = 'Poipet Branch';
update branches set latitude = 12.538800, longitude = 103.919900 where name = 'Pursat Branch';
update branches set latitude = 10.990800, longitude = 104.785200 where name = 'Takeo Branch';
update branches set latitude = 11.562500, longitude = 104.888900 where latitude is null;

-- -----------------------------------------------------------------------------
-- 013/210  20260730040000_self_service_scope
-- -----------------------------------------------------------------------------
-- Self-Service currently lets ANY logged-in user pick ANY employee from a
-- "Switch Employee" dropdown and view/act on their payslips, leave,
-- attendance, and clock in/out on their behalf — a real gap for a page
-- named "self-service". Default every role (staff and management alike) to
-- seeing only the employee record matching their own account email; add a
-- per-role override the Admin Portal can flip on for roles that should keep
-- cross-employee access (e.g. an HR assistant covering for others).
-- Super Admin is unaffected — it already bypasses everything via is_admin.

alter table app_roles add column if not exists self_service_all_employees boolean not null default false;

-- -----------------------------------------------------------------------------
-- 014/210  20260730050000_leave_scope_and_balance
-- -----------------------------------------------------------------------------
-- Same problem as Self-Service: /leave shows every employee's leave
-- requests plus Approve/Reject controls to anyone with the "leave" module,
-- including plain Employee/Staff accounts. Add a per-role override (default
-- off) so only roles that actually approve leave keep the full view; add a
-- leave day entitlement so individuals can see their own remaining balance.

alter table app_roles add column if not exists leave_view_all_employees boolean not null default false;
alter table employees add column if not exists annual_leave_days int not null default 18;

-- Roles whose job is to review/approve leave keep full visibility by default.
update app_roles set leave_view_all_employees = true
where name in ('HR Manager', 'Department Manager', 'HR Staff', 'CEO');

-- -----------------------------------------------------------------------------
-- 015/210  20260730060000_scope_more_modules
-- -----------------------------------------------------------------------------
-- Extend the same "own record only + admin-configurable override" pattern
-- (already applied to Self-Service and Leave) to Payroll, Attendance,
-- Performance, and Disciplinary — all pages that otherwise show every
-- employee's sensitive personal data to anyone holding that module.

alter table app_roles add column if not exists payroll_view_all_employees boolean not null default false;
alter table app_roles add column if not exists attendance_view_all_employees boolean not null default false;
alter table app_roles add column if not exists performance_view_all_employees boolean not null default false;
alter table app_roles add column if not exists disciplinary_view_all_employees boolean not null default false;

-- Roles whose job is to process/approve these on behalf of others keep full
-- visibility by default; individual-contributor roles (Employee, Staff) see
-- only their own records unless an admin flips the override on.
update app_roles set payroll_view_all_employees = true where name in ('HR Manager', 'CEO');
update app_roles set attendance_view_all_employees = true where name in ('HR Manager', 'Department Manager', 'HR Staff', 'CEO');
update app_roles set performance_view_all_employees = true where name in ('HR Manager', 'Department Manager', 'HR Staff', 'CEO');
update app_roles set disciplinary_view_all_employees = true where name in ('HR Manager', 'Department Manager', 'HR Staff', 'CEO');

-- -----------------------------------------------------------------------------
-- 016/210  20260730070000_leave_type_policies
-- -----------------------------------------------------------------------------
-- Per-type annual leave entitlements, so the Submit Leave form can show
-- "how many days left" for every leave type, not just Annual (which already
-- has its own per-employee override via employees.annual_leave_days).
-- A null default_days means the type is uncapped (e.g. unpaid leave).

create table if not exists leave_type_policies (
  type text primary key check (type in ('sick','maternity','paternity','unpaid','bereavement','study')),
  default_days int,
  updated_at timestamptz not null default now()
);

alter table leave_type_policies enable row level security;
create policy "leave_type_policies_select" on leave_type_policies for select to authenticated using (true);

insert into leave_type_policies (type, default_days) values
  ('sick', 14),
  ('maternity', 90),
  ('paternity', 7),
  ('unpaid', null),
  ('bereavement', 5),
  ('study', 10)
on conflict (type) do nothing;

-- -----------------------------------------------------------------------------
-- 017/210  20260730080000_fix_benefit_enrollment_status
-- -----------------------------------------------------------------------------
-- Self-Service's "Enroll in Plan" inserted status='active', while the
-- Benefits Administration page (and its stats: Total Enrolled, per-plan
-- enrolled counts, enrollment % bars) filters on status='enrolled'. Every
-- self-enrollment was silently invisible to those counts. Normalize
-- existing rows and the app code now writes 'enrolled' consistently.

update benefit_enrollments set status = 'enrolled' where status = 'active';

-- -----------------------------------------------------------------------------
-- 018/210  20260731000000_configurable_work_start_time
-- -----------------------------------------------------------------------------
-- The self-service Clock In "late" calculation was hardcoded to a 9:00 AM
-- start time, which doesn't match this company's actual 8:00 AM policy.
-- Make it a real system setting instead, editable from Settings > General.

insert into system_settings (key, value, type) values
  ('work_start_time', '08:00', 'text')
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- 019/210  20260731010000_update_hq_geofence_coords
-- -----------------------------------------------------------------------------
-- Correct Phnom Penh HQ's geofence to the real office coordinates (the
-- earlier value was an approximate city-center placeholder). Radius stays
-- at 100m, matching the existing default.

update branches
set latitude = 11.5714, longitude = 104.8936, geofence_radius_m = 100
where name = 'Phnom Penh HQ';

-- -----------------------------------------------------------------------------
-- 020/210  20260731020000_webauthn_fingerprint_checkin
-- -----------------------------------------------------------------------------
-- Lets staff register their phone/laptop fingerprint (via the browser's
-- WebAuthn platform authenticator) and requires it, together with the
-- existing geofence check, to clock in.
--
-- Actual signature verification happens server-side in the
-- webauthn-register / webauthn-authenticate edge functions using the
-- service role key. These tables are never written to directly by the
-- client — only read, so the UI can show "device registered" state and
-- let a user remove their own device. If we allowed client-side inserts,
-- anyone could register a credential under someone else's employee_id and
-- clock in as them.

create table if not exists webauthn_credentials (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  credential_id text not null unique,
  public_key text not null,
  counter bigint not null default 0,
  device_label text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create table if not exists webauthn_challenges (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  challenge text not null,
  purpose text not null check (purpose in ('register', 'authenticate')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes')
);

alter table webauthn_credentials enable row level security;
alter table webauthn_challenges enable row level security;

create policy "webauthn_credentials_select_own" on webauthn_credentials
  for select to authenticated
  using (employee_id in (select id from employees where email = auth.jwt() ->> 'email'));

-- No policies granted to `authenticated` on webauthn_challenges — only the
-- service role (used by the edge functions) can read/write it.

create or replace function public.delete_my_webauthn_credential(cred_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from webauthn_credentials
  where id = cred_id
    and employee_id in (select id from employees where email = auth.jwt() ->> 'email');
end;
$$;

grant execute on function public.delete_my_webauthn_credential(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 021/210  20260801000000_add_meeting_room_bookings
-- -----------------------------------------------------------------------------
-- Meeting room booking: two physical rooms (one small, one big), with a
-- shared schedule so anyone can see who/which department has a room at a
-- given time, and book an open slot themselves.

create extension if not exists btree_gist;

create table if not exists meeting_rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  capacity integer,
  color text not null default '#0D7377',
  created_at timestamptz not null default now()
);

insert into meeting_rooms (name, capacity, color)
select 'Small Meeting Room', 6, '#0D7377'
where not exists (select 1 from meeting_rooms where name = 'Small Meeting Room');

insert into meeting_rooms (name, capacity, color)
select 'Big Meeting Room', 20, '#7C3AED'
where not exists (select 1 from meeting_rooms where name = 'Big Meeting Room');

create table if not exists room_bookings (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references meeting_rooms(id) on delete cascade,
  title text not null,
  booked_by uuid not null references employees(id) on delete cascade,
  date date not null,
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  constraint room_bookings_time_valid check (end_time > start_time)
);

-- Belt-and-suspenders against double-booking a room for an overlapping
-- time window — enforced in the DB itself, not just in app code, so a race
-- between two people booking at once can't slip through.
alter table room_bookings drop constraint if exists room_bookings_no_overlap;
alter table room_bookings add constraint room_bookings_no_overlap
  exclude using gist (
    room_id with =,
    tsrange((date + start_time)::timestamp, (date + end_time)::timestamp) with &&
  );

alter table meeting_rooms enable row level security;
alter table room_bookings enable row level security;

drop policy if exists "meeting_rooms_select" on meeting_rooms;
create policy "meeting_rooms_select" on meeting_rooms for select to authenticated using (true);

drop policy if exists "room_bookings_select" on room_bookings;
create policy "room_bookings_select" on room_bookings for select to authenticated using (true);

drop policy if exists "room_bookings_insert" on room_bookings;
create policy "room_bookings_insert" on room_bookings for insert to authenticated with check (
  booked_by in (select id from employees where email = auth.jwt() ->> 'email')
);

drop policy if exists "room_bookings_delete_own_or_admin" on room_bookings;
create policy "room_bookings_delete_own_or_admin" on room_bookings for delete to authenticated using (
  booked_by in (select id from employees where email = auth.jwt() ->> 'email')
  or public.is_super_admin()
);

-- Give every non-admin role access to the new module (Super Admin already
-- has "*", and admin roles bypass module checks entirely).
update app_roles
set allowed_modules = allowed_modules || '{meeting-rooms}'::text[]
where not (allowed_modules @> '{meeting-rooms}'::text[])
  and not (allowed_modules @> '{"*"}'::text[]);

-- -----------------------------------------------------------------------------
-- 022/210  20260803000000_branch_manager_scoping
-- -----------------------------------------------------------------------------
-- Adds a real middle tier between "see everyone" and "see only yourself":
-- "see/manage only employees in my own branch". Previously the permission
-- model only had those two extremes, so "Department Manager" wasn't
-- actually scoped to a department/branch at all — it just saw everyone,
-- same as HR Manager for these modules.
--
-- Renames Department Manager -> Branch Manager and switches it from
-- company-wide visibility to branch-scoped visibility for the four
-- modules where "managing your own team" makes sense (leave, attendance,
-- performance, disciplinary). Payroll and Self-Service switching stay
-- self-only for this role, unchanged.

alter table app_roles
  add column if not exists leave_view_own_branch boolean not null default false,
  add column if not exists attendance_view_own_branch boolean not null default false,
  add column if not exists performance_view_own_branch boolean not null default false,
  add column if not exists disciplinary_view_own_branch boolean not null default false;

update app_roles
set
  name = 'Branch Manager',
  leave_view_all_employees = false,
  attendance_view_all_employees = false,
  performance_view_all_employees = false,
  disciplinary_view_all_employees = false,
  leave_view_own_branch = true,
  attendance_view_own_branch = true,
  performance_view_own_branch = true,
  disciplinary_view_own_branch = true
where name = 'Department Manager';

-- -----------------------------------------------------------------------------
-- 023/210  20260803010000_clarify_employee_staff_roles
-- -----------------------------------------------------------------------------
-- "Employee" and "Staff" had almost identical permissions (Staff only
-- additionally had Attendance + Documents) with no stated reason why —
-- looked like leftover demo-data duplication rather than an intentional
-- split. Keeping the module lists as-is (that small difference already
-- matches a real distinction: office/salaried staff vs. hourly/shift
-- staff who need attendance + document access front-and-center) but
-- making it explicit via the description shown on each role's card in
-- the Admin Portal, so it's no longer ambiguous which one to assign.

update app_roles
set description = 'Self-service access for salaried/office employees — leave, training, meeting rooms, and company updates.'
where name = 'Employee';

update app_roles
set description = 'Self-service access for hourly/shift-based staff — adds attendance tracking and document access alongside standard leave and training.'
where name = 'Staff';

update app_roles
set description = 'Manages their own branch''s workforce, leave, attendance, and performance — not other branches.'
where name = 'Branch Manager';

-- -----------------------------------------------------------------------------
-- 024/210  20260804000000_add_task_management
-- -----------------------------------------------------------------------------
-- Task management, available to every role: individual contributors track
-- and manage their own tasks; managers (the same set of roles that already
-- have company-wide or branch-scoped visibility elsewhere — CEO, HR
-- Manager, HR Staff, Branch Manager) can additionally assign tasks to and
-- report on the people they manage. Mirrors the exact scoping pattern
-- already used for leave/attendance/performance/disciplinary.

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  assigned_to uuid not null references employees(id) on delete cascade,
  assigned_by uuid not null references employees(id) on delete cascade,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'blocked', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_assigned_to_idx on tasks(assigned_to);
create index if not exists tasks_status_idx on tasks(status);

alter table tasks enable row level security;
drop policy if exists "authenticated_full_access" on tasks;
create policy "authenticated_full_access" on tasks for all to authenticated using (true) with check (true);

alter table app_roles
  add column if not exists task_view_all_employees boolean not null default false,
  add column if not exists task_view_own_branch boolean not null default false;

update app_roles set task_view_all_employees = true where name in ('CEO', 'HR Manager', 'HR Staff');
update app_roles set task_view_own_branch = true where name = 'Branch Manager';

-- Give every role the module itself; scope (own-only vs. team) is what
-- actually differs, same as Self-Service/Leave/etc.
update app_roles
set allowed_modules = allowed_modules || '{tasks}'::text[]
where not (allowed_modules @> '{tasks}'::text[])
  and not (allowed_modules @> '{"*"}'::text[]);

-- -----------------------------------------------------------------------------
-- 025/210  20260804010000_add_daily_work_logs
-- -----------------------------------------------------------------------------
-- Daily work log ("what did I do today") — a personal diary of work
-- entries an employee adds themselves, with day/week/month/year report
-- views. Lives as a new Self-Service tab, so it automatically inherits
-- that module's existing "Switch Employee" mechanism for any role that
-- already has self_service_all_employees — no new permission columns
-- needed.

create table if not exists work_logs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  log_date date not null,
  start_time time,
  end_time time,
  activity text not null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists work_logs_employee_date_idx on work_logs(employee_id, log_date);

alter table work_logs enable row level security;
drop policy if exists "authenticated_full_access" on work_logs;
create policy "authenticated_full_access" on work_logs for all to authenticated using (true) with check (true);

-- -----------------------------------------------------------------------------
-- 026/210  20260805000000_fix_it_asset_types
-- -----------------------------------------------------------------------------
-- Seed data picked each asset's name and type independently at random,
-- so devices ended up mislabeled (e.g. a "MacBook Pro 14"" shown as
-- type "Display", an "iPhone 13" shown as type "Laptop"). Backfill the
-- correct type for every existing row based on its name.

update it_assets set type = 'Laptop' where name in ('Dell Latitude 5440', 'MacBook Pro 14"', 'Lenovo ThinkPad T14') and type <> 'Laptop';
update it_assets set type = 'Mobile' where name in ('iPhone 13', 'Samsung Galaxy S22') and type <> 'Mobile';
update it_assets set type = 'Display' where name = 'Dell 24" Monitor' and type <> 'Display';
update it_assets set type = 'Peripheral' where name = 'Logitech MX Keys' and type <> 'Peripheral';

-- -----------------------------------------------------------------------------
-- 027/210  20260805010000_fix_employee_role_privilege_escalation
-- -----------------------------------------------------------------------------
-- Critical fix: the "Employee" role's allowed_modules had drifted to
-- contain a literal '*' entry plus nearly every module in the system.
-- usePermissions.can()/isAdmin both treat a '*' entry in allowed_modules
-- as a full wildcard, so every Employee-role user currently has silent
-- Super Admin rights (including Admin Portal access) instead of the
-- intended self-service-only scope. Reset to the documented baseline:
-- self-service, leave, training, meeting rooms, own records (plus the
-- company-wide tasks module every role already has).

update app_roles
set allowed_modules = array['dashboard','self-service','leave','leave-calendar','notifications','announcements','training','meeting-rooms','tasks']
where name = 'Employee';

-- -----------------------------------------------------------------------------
-- 028/210  20260805020000_add_employee_record_edit_permission
-- -----------------------------------------------------------------------------
-- The Employee Profile edit form (name, email, role, department, status,
-- reports-to) had no permission gate at all beyond "can view the
-- employees module" — so Branch Manager, whose authority per the role
-- description is limited to leave/attendance/performance/disciplinary
-- for their own branch, could silently rewrite ANY employee's role,
-- status, or manager company-wide. Add an explicit manage flag, off by
-- default, and grant it only to the roles with real HR authority over
-- employee records.

alter table app_roles add column if not exists employees_manage boolean not null default false;

update app_roles set employees_manage = true where name in ('HR Manager', 'CEO', 'HR Staff');

-- -----------------------------------------------------------------------------
-- 029/210  20260806000000_fix_self_service_all_employees_scoping
-- -----------------------------------------------------------------------------
-- The "Employee" role (an individual-contributor, self-service-only role
-- per its own description) had self_service_all_employees = true, while
-- every actual HR-authority role had it false — exactly backwards. This
-- let any regular Employee account use the "Switch Employee" picker in
-- Self-Service to browse every other employee's payslips, leave, and
-- attendance, including the Chairman's. Fix the scoping: only roles with
-- real HR authority over employee records can look up someone else's
-- self-service data (matches the employees_manage grant).

update app_roles set self_service_all_employees = false where name = 'Employee';
update app_roles set self_service_all_employees = true where name in ('HR Manager', 'CEO', 'HR Staff');

-- -----------------------------------------------------------------------------
-- 030/210  20260807000000_migrate_uploads_to_supabase_storage
-- -----------------------------------------------------------------------------
-- Candidate resumes, onboarding documents, and HR-managed employee avatars
-- were uploaded straight to Firebase Storage from the client. This app never
-- authenticates with Firebase (only Supabase), so those uploads depended on
-- the Firebase bucket/rules being manually set up to allow unauthenticated
-- writes — which was never done, and failed with a CORS/permission error on
-- every attempt. Move all of it onto Supabase Storage, which every request
-- already carries the user's real Supabase session for.
--
-- Buckets are public-read (same as the existing "avatars" bucket): every
-- page that renders these files does so with a plain URL in an <img>,
-- <object>, <iframe>, or <a href>, and access to the pages themselves is
-- already gated by the app's own module/permission system. Write access
-- follows this codebase's existing "authenticated_full_access" convention
-- (see the RLS section of the initial schema) rather than inventing a
-- stricter, inconsistent model just for storage.

insert into storage.buckets (id, name, public)
values ('resumes', 'resumes', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('onboarding-documents', 'onboarding-documents', true)
on conflict (id) do nothing;

create policy "resumes_public_read"
on storage.objects for select
to public
using (bucket_id = 'resumes');

create policy "resumes_authenticated_write"
on storage.objects for all
to authenticated
using (bucket_id = 'resumes')
with check (bucket_id = 'resumes');

create policy "onboarding_documents_public_read"
on storage.objects for select
to public
using (bucket_id = 'onboarding-documents');

create policy "onboarding_documents_authenticated_write"
on storage.objects for all
to authenticated
using (bucket_id = 'onboarding-documents')
with check (bucket_id = 'onboarding-documents');

-- The existing "avatars" bucket policies only let a user write under their
-- own `{auth.uid()}/...` folder (self-service "My Profile" photo). The
-- Employee Profile page also lets HR (employees_manage / is_admin) set any
-- employee's avatar under an `employees/...` prefix — add write access for
-- that path without touching the existing self-service policies.
create policy "avatars_hr_managed_write"
on storage.objects for all
to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = 'employees')
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = 'employees');

-- -----------------------------------------------------------------------------
-- 031/210  20260808000000_add_notification_entity_link
-- -----------------------------------------------------------------------------
-- Notifications only ever linked to a module's list page (e.g. "/onboarding"),
-- never to the specific record they were about, because nothing captured
-- which record that was. Every notify() call site already computes the
-- record's id for its accompanying audit-log entry — store it here too so
-- clicking a notification can jump straight to (and highlight) that record.

alter table notifications add column if not exists entity_id uuid;

-- -----------------------------------------------------------------------------
-- 032/210  20260810000000_attendance_unique_per_day
-- -----------------------------------------------------------------------------
-- attendance_records had only a non-unique index on (employee_id, date),
-- so a double-tap on "Clock In", or the geofence auto check-in prompt
-- racing a manual tap, could insert two rows for the same employee/day —
-- corrupting attendance totals and history. Enforce one row per
-- employee per day, and let the app upsert (clock-in overwrites an
-- existing row for today, e.g. one an admin pre-created as "absent")
-- instead of racing a plain insert.

-- Collapse any duplicates that already exist from that race before the
-- constraint can be added — keep the most complete row per employee/day
-- (has clock_out, then has clock_in, then most recent), drop the rest.
with ranked as (
  select id,
    row_number() over (
      partition by employee_id, date
      order by (clock_out is not null) desc, (clock_in is not null) desc, created_at desc
    ) as rn
  from attendance_records
)
delete from attendance_records
where id in (select id from ranked where rn > 1);

alter table attendance_records
  add constraint attendance_records_employee_date_unique unique (employee_id, date);

-- -----------------------------------------------------------------------------
-- 033/210  20260812000000_add_task_activities
-- -----------------------------------------------------------------------------
-- Task activity log: a chronological trail of everything that happens to a
-- task — creation, status changes, reassignments, and field edits — recorded
-- with the acting employee and a timestamp. Logging lives in a trigger so
-- every update path (board dropdown, edit modal, other clients) is captured
-- consistently, not just the places the UI happens to call.

create table if not exists task_activities (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  actor_id uuid references employees(id) on delete set null,
  action text not null check (action in ('created', 'status_changed', 'assigned', 'updated')),
  field text not null,
  old_value text,
  new_value text,
  created_at timestamptz not null default now()
);

create index if not exists task_activities_task_id_idx on task_activities(task_id, created_at desc);

alter table task_activities enable row level security;
drop policy if exists "authenticated_read_task_activities" on task_activities;
create policy "authenticated_read_task_activities" on task_activities
  for select to authenticated using (true);
drop policy if exists "authenticated_insert_task_activities" on task_activities;
create policy "authenticated_insert_task_activities" on task_activities
  for insert to authenticated with check (true);

-- Resolve the acting employee from the JWT email — the same mapping the
-- app uses everywhere else (employees.email matches the auth account email).
create or replace function tasks_log_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid;
  v_old_assignee text;
  v_new_assignee text;
begin
  select id into v_actor
  from employees
  where email = auth.jwt() ->> 'email'
  limit 1;

  if tg_op = 'INSERT' then
    insert into task_activities (task_id, actor_id, action, field, old_value, new_value)
    values (new.id, v_actor, 'created', 'task', null, new.title);
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      insert into task_activities (task_id, actor_id, action, field, old_value, new_value)
      values (new.id, v_actor, 'status_changed', 'status', old.status, new.status);
    end if;

    if new.assigned_to is distinct from old.assigned_to then
      select first_name || ' ' || last_name into v_old_assignee from employees where id = old.assigned_to;
      select first_name || ' ' || last_name into v_new_assignee from employees where id = new.assigned_to;
      insert into task_activities (task_id, actor_id, action, field, old_value, new_value)
      values (new.id, v_actor, 'assigned', 'assigned_to', v_old_assignee, v_new_assignee);
    end if;

    if new.title is distinct from old.title then
      insert into task_activities (task_id, actor_id, action, field, old_value, new_value)
      values (new.id, v_actor, 'updated', 'title', old.title, new.title);
    end if;

    if new.priority is distinct from old.priority then
      insert into task_activities (task_id, actor_id, action, field, old_value, new_value)
      values (new.id, v_actor, 'updated', 'priority', old.priority, new.priority);
    end if;

    if new.due_date is distinct from old.due_date then
      insert into task_activities (task_id, actor_id, action, field, old_value, new_value)
      values (new.id, v_actor, 'updated', 'due_date', old.due_date::text, new.due_date::text);
    end if;

    if new.description is distinct from old.description then
      insert into task_activities (task_id, actor_id, action, field, old_value, new_value)
      values (new.id, v_actor, 'updated', 'description', old.description, new.description);
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_task_activity on tasks;
create trigger trg_task_activity
after insert or update on tasks
for each row execute function tasks_log_activity();

-- Backfill a 'created' entry for tasks that already exist so their
-- activity feed isn't empty after this migration ships.
insert into task_activities (task_id, actor_id, action, field, old_value, new_value)
select id, assigned_by, 'created', 'task', null, title
from tasks t
where not exists (select 1 from task_activities a where a.task_id = t.id);

-- -----------------------------------------------------------------------------
-- 034/210  20260813000000_add_documents_file_url
-- -----------------------------------------------------------------------------
-- Add file_url to the documents table so uploaded files can be downloaded.
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_url text;

-- Create a Supabase Storage bucket for document files.
insert into storage.buckets (id, name, public)
values ('documents', 'documents', true)
on conflict (id) do nothing;

create policy "documents_public_read"
on storage.objects for select
to public
using (bucket_id = 'documents');

create policy "documents_authenticated_write"
on storage.objects for all
to authenticated
using (bucket_id = 'documents')
with check (bucket_id = 'documents');

-- -----------------------------------------------------------------------------
-- 035/210  20260813000001_branch_work_schedule
-- -----------------------------------------------------------------------------
-- Per-branch check-in/check-out schedule, so each branch can control its own
-- "late" and "early leave" thresholds instead of one company-wide time.
-- Nullable/optional, same pattern as the branch geofence columns: leave blank
-- to fall back to the company default (Settings > Work Start Time) for start,
-- or to skip early-leave detection entirely for end.
alter table branches add column if not exists work_start_time time;
alter table branches add column if not exists work_end_time time;

-- Mirrors late_minutes, tracked symmetrically for early clock-outs.
alter table attendance_records add column if not exists early_leave_minutes int not null default 0;

-- -----------------------------------------------------------------------------
-- 036/210  20260814000000_add_soft_delete
-- -----------------------------------------------------------------------------
-- Soft delete support (Recycle Bin).
-- Instead of permanently erasing rows, module pages now mark records as
-- deleted by setting deleted_at (+ who did it). The normal UI hides those
-- rows, and an admin-only Recycle Bin page can restore them or permanently
-- delete them.
--
-- Kept as hard delete on purpose (ephemeral / config / infra data):
--   notifications, app_roles, user_role_assignments,
--   webauthn_challenges, fcm_tokens, task_activities

alter table disciplinary_records       add column if not exists deleted_at timestamptz;
alter table disciplinary_records       add column if not exists deleted_by text;
alter table documents                  add column if not exists deleted_at timestamptz;
alter table documents                  add column if not exists deleted_by text;
alter table announcements              add column if not exists deleted_at timestamptz;
alter table announcements              add column if not exists deleted_by text;
alter table tasks                      add column if not exists deleted_at timestamptz;
alter table tasks                      add column if not exists deleted_by text;
alter table it_assets                  add column if not exists deleted_at timestamptz;
alter table it_assets                  add column if not exists deleted_by text;
alter table it_tickets                 add column if not exists deleted_at timestamptz;
alter table it_tickets                 add column if not exists deleted_by text;
alter table expense_records            add column if not exists deleted_at timestamptz;
alter table expense_records            add column if not exists deleted_by text;
alter table job_postings               add column if not exists deleted_at timestamptz;
alter table job_postings               add column if not exists deleted_by text;
alter table candidates                 add column if not exists deleted_at timestamptz;
alter table candidates                 add column if not exists deleted_by text;
alter table interviews                 add column if not exists deleted_at timestamptz;
alter table interviews                 add column if not exists deleted_by text;
alter table training_courses           add column if not exists deleted_at timestamptz;
alter table training_courses           add column if not exists deleted_by text;
alter table training_enrollments       add column if not exists deleted_at timestamptz;
alter table training_enrollments       add column if not exists deleted_by text;
alter table room_bookings              add column if not exists deleted_at timestamptz;
alter table room_bookings              add column if not exists deleted_by text;
alter table onboarding_checklist_tasks add column if not exists deleted_at timestamptz;
alter table onboarding_checklist_tasks add column if not exists deleted_by text;
alter table shift_assignments          add column if not exists deleted_at timestamptz;
alter table shift_assignments          add column if not exists deleted_by text;
alter table work_logs                  add column if not exists deleted_at timestamptz;
alter table work_logs                  add column if not exists deleted_by text;

-- room_bookings RLS only had select/insert/delete policies. Soft delete
-- issues an UPDATE, which would otherwise be blocked, so allow the same
-- people who may delete a booking to "delete" (soft) it.
drop policy if exists "room_bookings_update_own_or_admin" on room_bookings;
create policy "room_bookings_update_own_or_admin" on room_bookings for update to authenticated using (
  booked_by in (select id from employees where email = auth.jwt() ->> 'email')
  or public.is_super_admin()
) with check (true);

-- -----------------------------------------------------------------------------
-- 037/210  20260814000001_add_announcements_notification_source
-- -----------------------------------------------------------------------------
alter table notifications drop constraint if exists notifications_source_check;

alter table notifications
  add constraint notifications_source_check
  check (source is null or source in (
    'hire',
    'leave',
    'payroll',
    'branches',
    'system',
    'employees',
    'onboarding',
    'offboard',
    'finance',
    'it_management',
    'benefits',
    'tools',
    'announcements',
    'meeting_rooms',
    'meeting-rooms'
  )) not valid;

-- -----------------------------------------------------------------------------
-- 038/210  20260814010000_add_notification_recipients
-- -----------------------------------------------------------------------------
alter table notifications add column if not exists recipient_user_id text;

create index if not exists notifications_recipient_user_id_idx
  on notifications (recipient_user_id);

-- -----------------------------------------------------------------------------
-- 039/210  20260814010001_meeting_room_approval_and_notifications
-- -----------------------------------------------------------------------------
-- Meeting room booking approval workflow & notifications:
-- - All employees can submit room booking requests (status: 'pending')
-- - Includes attendees count, special requirements, and refreshments/water requests
-- - ONLY Admin and HR Managers can approve (status: 'approved') or reject (with reason)
-- - Regular employees ONLY have permission to cancel their own bookings (status: 'cancelled')
-- - Admin and HR Managers can also cancel previously approved bookings with a reason
-- - Rejection/cancellation clears the time slot so anyone can book again
-- - Notifications sent upon booking request, approval, rejection, and cancellation

alter table room_bookings
  add column if not exists status text not null default 'approved' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  add column if not exists attendees_count integer default 1,
  add column if not exists special_requirements text,
  add column if not exists refreshments text,
  add column if not exists approved_requirements text,
  add column if not exists declined_requirements text,
  add column if not exists approved_refreshments text,
  add column if not exists declined_refreshments text,
  add column if not exists approval_notes text,
  add column if not exists approved_by uuid references employees(id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists rejection_reason text,
  add column if not exists cancelled_by uuid references employees(id) on delete set null,
  add column if not exists cancelled_at timestamptz;

-- Set default for any new bookings created going forward to 'pending'
alter table room_bookings alter column status set default 'pending';

-- Drop previous exclusion constraint and recreate it so it blocks both pending and approved bookings.
-- No two active reservations (pending or approved) can double-book the same slot!
-- Only cancelled or rejected bookings release the slot.
alter table room_bookings drop constraint if exists room_bookings_no_overlap;
alter table room_bookings add constraint room_bookings_no_overlap
  exclude using gist (
    room_id with =,
    tsrange((date + start_time)::timestamp, (date + end_time)::timestamp) with &&
  ) where (status in ('pending', 'approved'));

-- Add meeting_rooms_approve permission flag to app_roles
alter table app_roles add column if not exists meeting_rooms_approve boolean not null default false;

-- Super Admin & HR Manager have it true by default
update app_roles set meeting_rooms_approve = true where is_admin = true or name in ('Super Admin', 'HR Manager');

-- Strict RLS update policy:
-- 1. Regular employees can edit their own pending bookings or cancel their own bookings
-- 2. Super Admin, Admin, HR Manager, or ANY role with meeting_rooms_approve = true can approve/reject
drop policy if exists "room_bookings_update" on room_bookings;
create policy "room_bookings_update" on room_bookings for update to authenticated
  using (
    booked_by in (select id from employees where email = auth.jwt() ->> 'email')
    or public.is_super_admin()
    or exists (
      select 1 from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
      and (ar.is_admin = true or ar.allowed_modules @> '{"*"}' or ar.meeting_rooms_approve = true or ar.name in ('HR Manager', 'Super Admin'))
    )
  )
  with check (
    -- Regular employee: can edit their own booking while pending, or cancel it
    (
      booked_by in (select id from employees where email = auth.jwt() ->> 'email')
      and status in ('pending', 'cancelled')
    )
    -- Admin, HR Manager, or any role with meeting_rooms_approve: full approval, rejection, and cancellation authority
    or public.is_super_admin()
    or exists (
      select 1 from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
      and (ar.is_admin = true or ar.allowed_modules @> '{"*"}' or ar.meeting_rooms_approve = true or ar.name in ('HR Manager', 'Super Admin'))
    )
  );

-- Update notifications.source check constraint to allow meeting room notifications
alter table notifications drop constraint if exists notifications_source_check;
alter table notifications add constraint notifications_source_check
  check (source in ('hire','leave','payroll','branches','system','employees','onboarding','offboard','finance','it_management','benefits','tools','meeting_rooms','meeting-rooms'));

-- Insert Training Room
insert into meeting_rooms (name, capacity, color)
select 'Training Room', 30, '#059669'
where not exists (select 1 from meeting_rooms where name = 'Training Room');

-- Rename Big Meeting Room to VIP Room
update meeting_rooms set name = 'VIP Room' where name = 'Big Meeting Room';

-- -----------------------------------------------------------------------------
-- 040/210  20260814020000_create_announcement_notification_fanout
-- -----------------------------------------------------------------------------
create or replace function public.create_announcement_notifications(
  p_announcement_id uuid,
  p_title text,
  p_message text,
  p_type text default 'info'
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  created_count integer := 0;
begin
  if not exists (
    select 1
    from user_role_assignments ura
    join app_roles ar on ar.id = ura.role_id
    where ura.user_id = auth.uid()::text
      and ar.name not in ('Employee', 'Staff')
      and (
        ar.is_admin
        or ar.allowed_modules @> array['announcements']::text[]
        or ar.allowed_modules @> array['*']::text[]
      )
  ) then
    raise exception 'Not authorized to notify employees about announcements';
  end if;

  insert into notifications (title, message, type, source, entity_id, recipient_user_id)
  select p_title, p_message, p_type, 'announcements', p_announcement_id, ura.user_id
  from user_role_assignments ura
  where ura.user_id is not null
    and ura.user_id <> auth.uid()::text;

  get diagnostics created_count = row_count;
  return created_count;
end;
$$;

grant execute on function public.create_announcement_notifications(uuid, text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 041/210  20260814030000_add_urgent_announcement_acknowledgements
-- -----------------------------------------------------------------------------
create table if not exists announcement_acknowledgements (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references announcements(id) on delete cascade,
  user_id text not null,
  accepted_at timestamptz not null default now(),
  unique (announcement_id, user_id)
);

create index if not exists announcement_acknowledgements_user_id_idx
  on announcement_acknowledgements (user_id);

alter table announcement_acknowledgements enable row level security;

drop policy if exists "announcement_acknowledgements_own_select" on announcement_acknowledgements;
create policy "announcement_acknowledgements_own_select"
  on announcement_acknowledgements for select to authenticated
  using (user_id = auth.uid()::text or public.is_super_admin());

drop policy if exists "announcement_acknowledgements_own_insert" on announcement_acknowledgements;
create policy "announcement_acknowledgements_own_insert"
  on announcement_acknowledgements for insert to authenticated
  with check (user_id = auth.uid()::text);

-- -----------------------------------------------------------------------------
-- 042/210  20260814040000_fix_urgent_acknowledgement_policies
-- -----------------------------------------------------------------------------
drop policy if exists "announcement_acknowledgements_own_select" on announcement_acknowledgements;
create policy "announcement_acknowledgements_own_select"
  on announcement_acknowledgements for select to authenticated
  using (user_id = auth.uid()::text or public.is_super_admin());

drop policy if exists "announcement_acknowledgements_own_insert" on announcement_acknowledgements;
create policy "announcement_acknowledgements_own_insert"
  on announcement_acknowledgements for insert to authenticated
  with check (user_id = auth.uid()::text);

drop policy if exists "announcement_acknowledgements_own_update" on announcement_acknowledgements;
create policy "announcement_acknowledgements_own_update"
  on announcement_acknowledgements for update to authenticated
  using (user_id = auth.uid()::text)
  with check (user_id = auth.uid()::text);

-- -----------------------------------------------------------------------------
-- 043/210  20260814050000_delete_announcement_notifications_on_delete
-- -----------------------------------------------------------------------------
create or replace function public.delete_announcement_notifications()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from notifications
  where source = 'announcements'
    and entity_id = old.id;

  return old;
end;
$$;

drop trigger if exists delete_announcement_notifications_after_delete on announcements;
create trigger delete_announcement_notifications_after_delete
  after delete on announcements
  for each row
  execute function public.delete_announcement_notifications();

-- -----------------------------------------------------------------------------
-- 044/210  20260814060000_enforce_per_announcement_acknowledgements
-- -----------------------------------------------------------------------------
delete from announcement_acknowledgements a
using announcement_acknowledgements b
where a.announcement_id = b.announcement_id
  and a.user_id = b.user_id
  and a.id > b.id;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'announcement_acknowledgements_announcement_id_user_id_key'
      and conrelid = 'announcement_acknowledgements'::regclass
  ) then
    alter table announcement_acknowledgements
      add constraint announcement_acknowledgements_announcement_id_user_id_key
      unique (announcement_id, user_id);
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 045/210  20260817000000_add_meeting_room_floor
-- -----------------------------------------------------------------------------
-- Add floor column to meeting_rooms and update existing rooms
alter table meeting_rooms
  add column if not exists floor integer not null default 3;

-- Update floors for standard rooms
update meeting_rooms set floor = 3 where name in ('Small Meeting Room', 'Training Room');
update meeting_rooms set floor = 5 where name in ('VIP Room', 'Big Meeting Room');

-- Ensure Training Room exists on Floor 3
insert into meeting_rooms (name, capacity, color, floor)
select 'Training Room', 30, '#059669', 3
where not exists (select 1 from meeting_rooms where name = 'Training Room');

-- Ensure VIP Room exists on Floor 5
update meeting_rooms set name = 'VIP Room', floor = 5 where name = 'Big Meeting Room';

-- -----------------------------------------------------------------------------
-- 046/210  20260817090000_add_user_account_status_function
-- -----------------------------------------------------------------------------
-- Function to get account status for a list of emails
-- invited = row exists in user_role_assignments (invited or pending)
-- has_account = auth user has been created (user_id is linked)
create or replace function get_user_account_status(emails text[])
returns table (
  email text,
  invited boolean,
  has_account boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    ura.email,
    true as invited,
    (ura.user_id is not null) as has_account
  from user_role_assignments ura
  where ura.email = any(emails);
end;
$$;

grant execute on function get_user_account_status(text[]) to authenticated;

-- -----------------------------------------------------------------------------
-- 047/210  20260817152000_fix_admin_role_lookup_by_email
-- -----------------------------------------------------------------------------
-- Make Super Admin detection and first-login role linking tolerate assignment
-- rows that are matched by account email before user_id is populated.

create or replace function public.is_super_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (
      select ar.is_admin
      from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
        or lower(ura.email) = lower(auth.jwt() ->> 'email')
      order by (ura.user_id = auth.uid()) desc
      limit 1
    ),
    false
  );
$$;

create or replace function public.link_my_role_assignment()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update user_role_assignments
  set user_id = auth.uid(), updated_at = now()
  where lower(email) = lower(auth.jwt() ->> 'email')
    and user_id is null;
end;
$$;

grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.link_my_role_assignment() to authenticated;

-- -----------------------------------------------------------------------------
-- 048/210  20260817154000_soft_delete_user_assignments
-- -----------------------------------------------------------------------------
-- User Management delete now moves account assignments to the Recycle Bin.
-- The Auth account is kept until an admin chooses "Delete forever" there.

alter table user_role_assignments add column if not exists deleted_at timestamptz;
alter table user_role_assignments add column if not exists deleted_by text;

-- -----------------------------------------------------------------------------
-- 049/210  20260818000000_add_soft_delete_to_all_report_tables
-- -----------------------------------------------------------------------------
-- Add soft delete columns (deleted_at, deleted_by) to remaining report tables
-- so all modules report deletion date/time and actor.

alter table leave_requests      add column if not exists deleted_at timestamptz;
alter table leave_requests      add column if not exists deleted_by text;

alter table payroll_records     add column if not exists deleted_at timestamptz;
alter table payroll_records     add column if not exists deleted_by text;

alter table onboarding_requests add column if not exists deleted_at timestamptz;
alter table onboarding_requests add column if not exists deleted_by text;

alter table shifts              add column if not exists deleted_at timestamptz;
alter table shifts              add column if not exists deleted_by text;

alter table employees           add column if not exists deleted_at timestamptz;
alter table employees           add column if not exists deleted_by text;

-- -----------------------------------------------------------------------------
-- 050/210  20260818090000_soft_delete_employees
-- -----------------------------------------------------------------------------
-- Employee Directory deletions are recoverable through the Recycle Bin.
alter table employees add column if not exists deleted_at timestamptz;
alter table employees add column if not exists deleted_by text;

create index if not exists employees_deleted_at_idx on employees (deleted_at);

-- -----------------------------------------------------------------------------
-- 051/210  20260818100000_soft_delete_attendance_and_onboarding_documents
-- -----------------------------------------------------------------------------
-- Make the remaining recoverable business-record delete actions use the Recycle Bin.
alter table attendance_records add column if not exists deleted_at timestamptz;
alter table attendance_records add column if not exists deleted_by text;
alter table onboarding_documents add column if not exists deleted_at timestamptz;
alter table onboarding_documents add column if not exists deleted_by text;

create index if not exists attendance_records_deleted_at_idx on attendance_records (deleted_at);
create index if not exists onboarding_documents_deleted_at_idx on onboarding_documents (deleted_at);

-- -----------------------------------------------------------------------------
-- 052/210  20260819000000_configurable_work_schedule
-- -----------------------------------------------------------------------------
insert into system_settings (key, value, type) values
  ('work_start_time', '08:00', 'text'), ('work_end_time', '17:00', 'text'),
  ('working_days', '[1,2,3,4,5,6]', 'text'), ('saturday_start_time', '08:00', 'text'),
  ('saturday_end_time', '12:00', 'text'), ('late_grace_minutes', '15', 'number'),
  ('early_leave_grace_minutes', '15', 'number'), ('checkout_reminder_minutes', '15', 'number')
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- 053/210  20260819010000_leave_approval_permission
-- -----------------------------------------------------------------------------
-- Fixes: a plain "Employee" role could approve/reject other people's leave.
--
-- Two separate defects produced that:
--
-- 1. /leave derived its manage rights purely from the two *visibility* flags
--    (leave_view_all_employees / leave_view_own_branch), so any role allowed
--    to SEE the team's leave automatically got Approve/Reject buttons too.
--    Viewing a team calendar and deciding a request are different jobs.
--
-- 2. leave_requests still carried the blanket "authenticated_full_access"
--    RLS policy from the initial schema, so the UI check was cosmetic: any
--    signed-in user could approve any request by calling the API directly.
--
-- This adds an explicit approve capability (mirroring the existing
-- meeting_rooms_approve flag) and enforces it in the database, so revoking it
-- in the Admin Portal actually takes effect instead of only hiding buttons.

alter table app_roles add column if not exists leave_approve boolean not null default false;

-- Roles whose actual job is reviewing leave keep the capability. Everyone
-- else (including any role that merely has leave visibility) starts with it
-- off and must be granted it explicitly in the Admin Portal.
update app_roles
set leave_approve = true
where is_admin = true
   or allowed_modules @> '{"*"}'
   or name in ('Super Admin', 'HR Manager', 'Branch Manager', 'Department Manager', 'HR Staff', 'CEO');

-- The self-cancel flow in the UI tries status='cancelled' first and only falls
-- back to 'rejected' because the original check constraint refused it. Allow
-- the honest value so a withdrawn request is no longer recorded as a rejection.
alter table leave_requests drop constraint if exists leave_requests_status_check;
alter table leave_requests add constraint leave_requests_status_check
  check (status in ('pending', 'approved', 'rejected', 'cancelled'));

-- Does the calling user's role permit deciding leave requests?
create or replace function public.can_approve_leave()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (
      select ar.is_admin or ar.allowed_modules @> '{"*"}' or ar.leave_approve
      from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
      limit 1
    ),
    false
  );
$$;

-- The employee row belonging to the calling user, used to tell "cancelling my
-- own request" apart from "rejecting someone else's".
create or replace function public.my_employee_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select id
  from employees
  where lower(email) = lower(auth.jwt() ->> 'email')
  limit 1;
$$;

create or replace function public.enforce_leave_approval_permission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- No JWT = service_role / trusted backend context, which already bypasses
  -- RLS entirely. Don't second-guess it here.
  if auth.uid() is null then
    return new;
  end if;

  if new.status is distinct from old.status then
    -- Nobody approves without the capability — including approving your own.
    if new.status = 'approved' and not public.can_approve_leave() then
      raise exception 'Your role is not permitted to approve leave requests'
        using errcode = '42501';
    end if;

    -- Rejecting/cancelling someone else's request is an approver action;
    -- withdrawing your own pending request is not.
    if new.status in ('rejected', 'cancelled')
       and not public.can_approve_leave()
       and new.employee_id is distinct from public.my_employee_id() then
      raise exception 'Your role is not permitted to reject leave requests'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_leave_approval on leave_requests;
create trigger trg_enforce_leave_approval
before update on leave_requests
for each row
execute function public.enforce_leave_approval_permission();

grant execute on function public.can_approve_leave() to authenticated;
grant execute on function public.my_employee_id() to authenticated;

-- -----------------------------------------------------------------------------
-- 054/210  20260820000000_add_onboarding_document_due_date
-- -----------------------------------------------------------------------------
-- The onboarding checklist ("Document Collection" / "IT & Equipment Setup" /
-- "Training & Orientation" / "Final Sign-off" cards on the Onboarding page)
-- has no deadline concept — items only ever show "pending" or "complete".
-- HR asked for each item to carry a due date/time so an incomplete item past
-- its deadline reads as overdue in the checklist. Overdue itself stays a
-- client-computed state (due_date < now && not complete), matching the
-- existing pattern in onboarding_checklist_tasks / the /onboarding-checklist
-- page, so no scheduled job is needed to flip anything in the database.

    alter table onboarding_documents add column if not exists due_date timestamptz;

-- -----------------------------------------------------------------------------
-- 055/210  20260820010000_backfill_onboarding_due_dates
-- -----------------------------------------------------------------------------
-- Checklist deadlines now get set automatically when onboarding starts
-- (see src/lib/onboarding.ts STAGE_DEFAULT_DUE_DAYS), anchored to the
-- onboarding request's created_at. That only covers newly-created requests
-- going forward — this backfills the still-in-progress ones that were
-- created before due dates existed, so their checklists start following
-- the same schedule instead of staying permanently dateless.

update onboarding_documents d
set due_date = r.created_at + (
  case d.stage
    when 'document' then interval '3 days'
    when 'it_setup' then interval '7 days'
    when 'training' then interval '14 days'
    when 'complete' then interval '21 days'
    else interval '7 days'
  end
)
from onboarding_requests r
where d.onboarding_request_id = r.id
  and d.due_date is null
  and d.status <> 'complete'
  and r.status <> 'completed';

update onboarding_checklist_tasks t
set due_date = (
  r.created_at + (
    case t.category
      when 'documents' then interval '3 days'
      when 'it_setup' then interval '7 days'
      when 'training' then interval '14 days'
      when 'general' then interval '21 days'
      else interval '7 days'
    end
  )
)::date
from onboarding_requests r
where t.onboarding_request_id = r.id
  and t.due_date is null
  and t.completed = false
  and r.status <> 'completed';

-- -----------------------------------------------------------------------------
-- 056/210  20260820090000_add_urgent_announcement_alert_hours
-- -----------------------------------------------------------------------------
alter table announcements
  add column if not exists urgent_alert_hours int not null default 24;

alter table announcements
  drop constraint if exists announcements_urgent_alert_hours_check;

alter table announcements
  add constraint announcements_urgent_alert_hours_check
  check (urgent_alert_hours between 1 and 168);

-- -----------------------------------------------------------------------------
-- 057/210  20260820110000_add_email_otps
-- -----------------------------------------------------------------------------
create table if not exists public.email_otps (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,
  email      text not null,
  otp_hash   text not null,
  attempts   int not null default 0,
  verified   boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index idx_email_otps_email on public.email_otps(email);
create index idx_email_otps_expires on public.email_otps(expires_at);

alter table public.email_otps enable row level security;

create policy "Service role full access on email_otps"
  on public.email_otps
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- Auto-cleanup: delete expired OTPs older than 1 hour
create or replace function public.cleanup_expired_otps()
returns void
language sql
security definer
as $$
  delete from public.email_otps
  where expires_at < now() - interval '1 hour';
$$;

-- -----------------------------------------------------------------------------
-- 058/210  20260820113000_add_password_reset_requests
-- -----------------------------------------------------------------------------
create table if not exists public.password_reset_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  email text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  acted_at timestamptz,
  acted_by uuid references auth.users(id) on delete set null,
  admin_note text,
  reset_link_sent_at timestamptz
);

create index if not exists password_reset_requests_status_idx
  on public.password_reset_requests(status);

create index if not exists password_reset_requests_email_idx
  on public.password_reset_requests(email);

alter table public.password_reset_requests enable row level security;

drop policy if exists "admins can read password reset requests" on public.password_reset_requests;
create policy "admins can read password reset requests"
  on public.password_reset_requests
  for select
  to authenticated
  using (
    exists (
      select 1
      from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
        and ura.deleted_at is null
        and (ar.is_admin = true or ar.allowed_modules @> array['*']::text[] or ar.allowed_modules @> array['settings']::text[])
    )
  );

alter table notifications drop constraint if exists notifications_source_check;
alter table notifications add constraint notifications_source_check
  check (source in (
    'hire','leave','payroll','branches','system','employees','onboarding','offboard','finance',
    'it_management','benefits','training','tools','announcements','meeting_rooms','meeting-rooms',
    'password_reset'
  ));

do $$
begin
  alter publication supabase_realtime add table password_reset_requests;
exception
  when duplicate_object then null;
end $$;

-- -----------------------------------------------------------------------------
-- 059/210  20260821000000_attendance_checkin_notifications
-- -----------------------------------------------------------------------------
-- Attendance check-in/check-out notifications. Both "who receives them" and
-- "how often they fire" are admin-configurable rather than hardcoded:
--
-- 1. attendance_notify (per-role, mirrors leave_approve / meeting_rooms_approve)
--    — off by default; an admin opts individual roles in from the Admin Portal.
-- 2. attendance_notify_scope (system_settings) — "exceptions" (only late
--    check-ins / early checkouts) or "all" (every check-in and check-out).
--    Defaults to "exceptions" so a full team clocking in twice a day doesn't
--    flood the people who opted in.

alter table app_roles add column if not exists attendance_notify boolean not null default false;

update app_roles
set attendance_notify = true
where is_admin = true
   or allowed_modules @> '{"*"}'
   or name in ('Super Admin', 'HR Manager', 'Branch Manager', 'Department Manager', 'HR Staff');

alter table notifications drop constraint if exists notifications_source_check;
alter table notifications add constraint notifications_source_check
  check (source in (
    'hire','leave','payroll','branches','system','employees','onboarding','offboard','finance',
    'it_management','benefits','training','tools','announcements','meeting_rooms','meeting-rooms',
    'password_reset','attendance'
  ));

insert into system_settings (key, value, type) values
  ('attendance_notify_scope', 'exceptions', 'text')
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- 060/210  20260821130000_restrict_notifications_to_recipients
-- -----------------------------------------------------------------------------
-- Restrict notification visibility to intended recipients.
--
-- Bug: password reset request notifications are addressed to admins via
-- recipient_user_id, but the notifications table still uses the blanket
-- "authenticated_full_access" policy from the initial schema
-- (USING (true) WITH CHECK (true)). Any authenticated user could read,
-- update, or delete every notification row directly via the API, and
-- Realtime postgres_changes delivered admin-only notifications (e.g.
-- source = 'password_reset') to every connected client.
--
-- The UI filtered rows client-side (.or(recipient_user_id.is.null,...)),
-- but that is not enforcement. This migration makes the database enforce
-- recipient scoping:
--   - select/update: only the recipient, or broadcast rows (recipient null)
--   - insert: stays open to authenticated users (client-side notify()
--     legitimately targets other users, e.g. leave approvers); edge
--     functions use the service role key which bypasses RLS anyway
--   - delete: own/broadcast rows, plus Super Admins (announcement cleanup)

drop policy if exists "authenticated_full_access" on notifications;

create policy "notifications_select_own_or_broadcast"
  on notifications for select
  to authenticated
  using (
    recipient_user_id is null
    or recipient_user_id = auth.uid()::text
  );

create policy "notifications_insert_authenticated"
  on notifications for insert
  to authenticated
  with check (true);

create policy "notifications_update_own_or_broadcast"
  on notifications for update
  to authenticated
  using (
    recipient_user_id is null
    or recipient_user_id = auth.uid()::text
  )
  with check (
    recipient_user_id is null
    or recipient_user_id = auth.uid()::text
  );

create policy "notifications_delete_own_broadcast_or_admin"
  on notifications for delete
  to authenticated
  using (
    recipient_user_id is null
    or recipient_user_id = auth.uid()::text
    or public.is_super_admin()
  );

-- -----------------------------------------------------------------------------
-- 061/210  20260824000000_mon_fri_schedule_with_unpaid_break
-- -----------------------------------------------------------------------------
-- Mon–Fri schedule with an unpaid 12:00–13:00 lunch break.
-- Updates the existing working_days row (older installs seeded [1,2,3,4,5,6])
-- and seeds the break window used to deduct break time from worked hours.
update system_settings set value = '[1,2,3,4,5]'
where key = 'working_days' and value <> '[1,2,3,4,5]';

insert into system_settings (key, value, type) values
  ('break_start_time', '12:00', 'text'), ('break_end_time', '13:00', 'text')
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- 062/210  20260824010000_saturday_half_day
-- -----------------------------------------------------------------------------
-- Saturday is a half working day (08:00–12:00): restore day 6 in working_days.
-- Branch-level hour overrides now skip Saturdays, so saturday_end_time applies.
update system_settings set value = '[1,2,3,4,5,6]'
where key = 'working_days' and value <> '[1,2,3,4,5,6]';

-- -----------------------------------------------------------------------------
-- 063/210  20260824020000_default_timezone_cambodia
-- -----------------------------------------------------------------------------
-- Company runs on Cambodia time (ICT, UTC+7). The timezone setting drives
-- all clock in/out recording and "today" logic, independent of device clocks.
insert into system_settings (key, value, type) values
  ('timezone', 'Asia/Phnom_Penh', 'text')
on conflict (key) do update set value = excluded.value;

-- -----------------------------------------------------------------------------
-- 064/210  20260824030000_password_reset_requests_soft_delete
-- -----------------------------------------------------------------------------
-- Soft delete support (Recycle Bin) for password_reset_requests.
-- Admins can clear old/processed reset requests from the Admin Portal list;
-- they are hidden there but remain recoverable from the Recycle Bin page.

alter table password_reset_requests add column if not exists deleted_at timestamptz;
alter table password_reset_requests add column if not exists deleted_by text;

-- The client soft-deletes (UPDATE) and permanently deletes (DELETE) rows
-- directly, so mirror the existing admin SELECT policy for those actions.
drop policy if exists "admins can update password reset requests" on password_reset_requests;
create policy "admins can update password reset requests"
  on public.password_reset_requests
  for update
  to authenticated
  using (
    exists (
      select 1
      from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
        and ura.deleted_at is null
        and (ar.is_admin = true or ar.allowed_modules @> array['*']::text[] or ar.allowed_modules @> array['settings']::text[])
    )
  )
  with check (
    exists (
      select 1
      from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
        and ura.deleted_at is null
        and (ar.is_admin = true or ar.allowed_modules @> array['*']::text[] or ar.allowed_modules @> array['settings']::text[])
    )
  );

drop policy if exists "admins can delete password reset requests" on password_reset_requests;
create policy "admins can delete password reset requests"
  on public.password_reset_requests
  for delete
  to authenticated
  using (
    exists (
      select 1
      from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
        and ura.deleted_at is null
        and (ar.is_admin = true or ar.allowed_modules @> array['*']::text[] or ar.allowed_modules @> array['settings']::text[])
    )
  );

-- -----------------------------------------------------------------------------
-- 065/210  20260825000000_add_tasks_notification_source
-- -----------------------------------------------------------------------------
-- Allow "tasks" notifications (sent when a task is assigned/reassigned to
-- an employee, see notifyTaskAssignees in src/pages/tasks/page.tsx).

alter table notifications drop constraint if exists notifications_source_check;
alter table notifications add constraint notifications_source_check
  check (source in (
    'hire','leave','payroll','branches','system','employees','onboarding','offboard','finance',
    'it_management','benefits','training','tools','announcements','meeting_rooms','meeting-rooms',
    'password_reset','attendance','tasks'
  ));

-- -----------------------------------------------------------------------------
-- 066/210  20260825100000_add_outside_work_to_tasks
-- -----------------------------------------------------------------------------
-- Extend the tasks table with "outside work" check-in/out fields.
-- When a task is flagged is_outside_work, the assignee checks in (captures
-- location + photo) when arriving on site, and checks out (captures again)
-- when leaving.  Regular tasks leave all work_* columns NULL.

alter table tasks
  add column if not exists is_outside_work boolean not null default false,
  add column if not exists work_status text check (work_status in ('checked_in', 'checked_out')),
  add column if not exists work_checked_in_at timestamptz,
  add column if not exists work_checked_out_at timestamptz,
  add column if not exists work_lat numeric(9, 6),
  add column if not exists work_lng numeric(9, 6),
  add column if not exists work_accuracy_m integer,
  add column if not exists work_address text,
  add column if not exists work_image_url text,
  add column if not exists work_check_out_lat numeric(9, 6),
  add column if not exists work_check_out_lng numeric(9, 6),
  add column if not exists work_check_out_accuracy_m integer,
  add column if not exists work_check_out_address text,
  add column if not exists work_check_out_image_url text;

-- Public-read bucket for work-site proof photos.
insert into storage.buckets (id, name, public)
values ('outside-work-images', 'outside-work-images', true)
on conflict (id) do nothing;

drop policy if exists "outside_work_images_public_read" on storage.objects;
create policy "outside_work_images_public_read"
on storage.objects for select
using (bucket_id = 'outside-work-images');

drop policy if exists "outside_work_images_authenticated_write" on storage.objects;
create policy "outside_work_images_authenticated_write"
on storage.objects for all
to authenticated
using (bucket_id = 'outside-work-images')
with check (bucket_id = 'outside-work-images');

-- -----------------------------------------------------------------------------
-- 067/210  20260826000000_add_work_media_urls
-- -----------------------------------------------------------------------------
-- Add JSONB columns for storing multiple media items (images + videos)
-- for outside work check-in and check-out.
-- Each column stores an array of objects: [{ url, type, name }]

alter table tasks
  add column if not exists work_media_urls jsonb,
  add column if not exists work_check_out_media_urls jsonb;

comment on column tasks.work_media_urls is 'Array of {url, type: "image"|"video", name} for check-in media stored in S3';
comment on column tasks.work_check_out_media_urls is 'Array of {url, type: "image"|"video", name} for check-out media stored in S3';

-- -----------------------------------------------------------------------------
-- 068/210  20260826010000_add_tasks_notification_source
-- -----------------------------------------------------------------------------
-- Add 'tasks' to the notifications source check constraint
-- so task assignment notifications can be inserted with source = 'tasks'.

alter table notifications drop constraint if exists notifications_source_check;
alter table notifications add constraint notifications_source_check
  check (source in (
    'hire','leave','payroll','branches','system','employees','onboarding','offboard','finance',
    'it_management','benefits','training','tools','announcements','meeting_rooms','meeting-rooms',
    'password_reset','attendance','tasks'
  ));

-- -----------------------------------------------------------------------------
-- 069/210  20260827000000_add_soft_delete_to_branches
-- -----------------------------------------------------------------------------
-- Add soft delete columns to branches so super admin can delete
-- branches and restore them from the Recycle Bin.

alter table branches add column if not exists deleted_at timestamptz;
alter table branches add column if not exists deleted_by text;

-- -----------------------------------------------------------------------------
-- 070/210  20260827000001_add_telegram_notifications
-- -----------------------------------------------------------------------------
-- Telegram group notifications for attendance events (check-in, checkout,
-- late check-in, early checkout), sent via the send-telegram-notification
-- Edge Function. The bot token and chat id are Edge Function secrets
-- (TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID) — never stored in the database.
-- This setting just toggles whether notifyAttendanceEvent() dispatches to
-- Telegram at all; off by default until an admin configures the bot and
-- flips it on from Settings -> Notifications.
insert into system_settings (key, value, type) values
  ('telegram_notify_enabled', 'false', 'boolean')
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- 071/210  20260827010000_fix_notifications_rls_policies
-- -----------------------------------------------------------------------------
-- Fix: the notifications table's RLS policies had drifted from migration
-- 20260821130000_restrict_notifications_to_recipients.sql — the live
-- database only had a single SELECT policy left ("users_read_own_notifications",
-- requiring recipient_user_id::uuid = auth.uid() with no broadcast/null
-- clause) and NO insert/update/delete policies at all. With RLS enabled and
-- no INSERT policy, every client-side notify() call (leave, meeting rooms,
-- announcements fallback, attendance) was silently failing to write —
-- confirmed via the notifications table showing zero rows for those sources
-- despite leave_requests/room_bookings being created successfully. Only
-- notifications created via a service-role Edge Function (e.g.
-- request-password-reset) still worked, since the service role bypasses RLS.
--
-- This restores the full policy set from 20260821130000 as a tracked
-- migration (drop-if-exists first so it's safe regardless of whatever
-- ad-hoc state the live policies are currently in).

drop policy if exists "users_read_own_notifications" on notifications;
drop policy if exists "authenticated_full_access" on notifications;
drop policy if exists "notifications_select_own_or_broadcast" on notifications;
drop policy if exists "notifications_insert_authenticated" on notifications;
drop policy if exists "notifications_update_own_or_broadcast" on notifications;
drop policy if exists "notifications_delete_own_broadcast_or_admin" on notifications;

create policy "notifications_select_own_or_broadcast"
  on notifications for select
  to authenticated
  using (
    recipient_user_id is null
    or recipient_user_id = auth.uid()::text
  );

create policy "notifications_insert_authenticated"
  on notifications for insert
  to authenticated
  with check (true);

create policy "notifications_update_own_or_broadcast"
  on notifications for update
  to authenticated
  using (
    recipient_user_id is null
    or recipient_user_id = auth.uid()::text
  )
  with check (
    recipient_user_id is null
    or recipient_user_id = auth.uid()::text
  );

create policy "notifications_delete_own_broadcast_or_admin"
  on notifications for delete
  to authenticated
  using (
    recipient_user_id is null
    or recipient_user_id = auth.uid()::text
    or public.is_super_admin()
  );

-- -----------------------------------------------------------------------------
-- 072/210  20260828083000_update_attendance_status_ontime
-- -----------------------------------------------------------------------------
-- Update attendance_records status check constraint to include 'ontime' and set default 'ontime'
alter table public.attendance_records drop constraint if exists attendance_records_status_check;

alter table public.attendance_records add constraint attendance_records_status_check
  check (status in ('ontime', 'present', 'absent', 'late', 'half_day', 'remote', 'wfh', 'holiday'));

alter table public.attendance_records alter column status set default 'ontime';

update public.attendance_records set status = 'ontime' where status = 'present';

-- -----------------------------------------------------------------------------
-- 073/210  20260828091000_add_branch_admin_role
-- -----------------------------------------------------------------------------
-- Add or update Branch Admin role in app_roles
insert into app_roles (
  name,
  description,
  color,
  is_admin,
  allowed_modules,
  employees_manage,
  self_service_all_employees,
  leave_view_all_employees,
  leave_approve,
  payroll_view_all_employees,
  attendance_view_all_employees,
  performance_view_all_employees,
  disciplinary_view_all_employees,
  leave_view_own_branch,
  attendance_view_own_branch,
  performance_view_own_branch,
  disciplinary_view_own_branch,
  task_view_all_employees,
  task_view_own_branch,
  meeting_rooms_approve,
  attendance_notify
)
values (
  'Branch Admin',
  'Full administrative control and management within assigned branch',
  '#253C7D',
  false,
  array[
    'dashboard',
    'employees',
    'branches',
    'analytics',
    'onboarding',
    'onboarding-checklist',
    'leave',
    'leave-calendar',
    'hire',
    'offboard',
    'org-chart',
    'performance',
    'attendance',
    'training',
    'disciplinary',
    'shifts',
    'payroll',
    'payroll-approval',
    'finance',
    'it-management',
    'benefits',
    'tools',
    'announcements',
    'documents',
    'reports',
    'audit-log',
    'self-service',
    'notifications',
    'unity-apps',
    'meeting-rooms',
    'tasks',
    'settings'
  ],
  true,
  false,
  false,
  true,
  false,
  false,
  false,
  false,
  true,
  true,
  true,
  true,
  false,
  true,
  true,
  true
)
on conflict (name) do update set
  description = excluded.description,
  color = excluded.color,
  allowed_modules = excluded.allowed_modules,
  employees_manage = true,
  leave_approve = true,
  leave_view_own_branch = true,
  attendance_view_own_branch = true,
  performance_view_own_branch = true,
  disciplinary_view_own_branch = true,
  task_view_own_branch = true,
  meeting_rooms_approve = true,
  attendance_notify = true;

-- -----------------------------------------------------------------------------
-- 074/210  20260828095800_allow_branch_admin_ura_select
-- -----------------------------------------------------------------------------
-- Allow Branch Admins to read role assignments for employees in their branch
create or replace function public.is_branch_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from user_role_assignments ura
    join app_roles ar on ar.id = ura.role_id
    where (ura.user_id = auth.uid() or lower(ura.email) = lower(auth.jwt() ->> 'email'))
      and (ar.name = 'Branch Admin' or ar.name = 'Super Admin' or ar.is_admin = true)
      and ura.deleted_at is null
  );
$$;

grant execute on function public.is_branch_admin() to authenticated;

drop policy if exists "ura_select_own_or_admin" on user_role_assignments;

create policy "ura_select_own_or_admin" on user_role_assignments for select to authenticated
  using (
    user_id = auth.uid()
    or lower(email) = lower(auth.jwt() ->> 'email')
    or public.is_super_admin()
    or (
      public.is_branch_admin()
      and exists (
        select 1
        from employees branch_emp
        join employees my_emp on my_emp.branch_id = branch_emp.branch_id
        where lower(branch_emp.email) = lower(user_role_assignments.email)
          and lower(my_emp.email) = lower(auth.jwt() ->> 'email')
          and branch_emp.deleted_at is null
          and my_emp.deleted_at is null
      )
    )
  );

-- -----------------------------------------------------------------------------
-- 075/210  20260828104500_add_hiring_requests
-- -----------------------------------------------------------------------------
-- Add hiring_requests table for branch employee requisitions
create table if not exists hiring_requests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  department text not null,
  branch_id uuid references branches(id) on delete set null,
  requested_by_id uuid references employees(id) on delete set null,
  requested_by_name text not null,
  requested_by_email text,
  headcount int not null default 1,
  employment_type text not null default 'full-time' check (employment_type in ('full-time','part-time','contract','internship')),
  salary_min numeric(12,2),
  salary_max numeric(12,2),
  justification text,
  urgency text not null default 'medium' check (urgency in ('low','medium','high','urgent')),
  status text not null default 'pending' check (status in ('pending','approved','rejected','fulfilled')),
  reviewed_by text,
  reviewed_at timestamptz,
  rejection_reason text,
  job_posting_id uuid references job_postings(id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by text
);

create index if not exists idx_hiring_requests_branch_id on hiring_requests(branch_id);
create index if not exists idx_hiring_requests_status on hiring_requests(status);

-- Enable RLS
alter table hiring_requests enable row level security;

-- Drop existing policies if they already exist to allow safe re-execution
drop policy if exists "Allow read hiring_requests for authenticated users" on hiring_requests;
drop policy if exists "Allow insert hiring_requests for authenticated users" on hiring_requests;
drop policy if exists "Allow update hiring_requests for authenticated users" on hiring_requests;

-- Recreate policies
create policy "Allow read hiring_requests for authenticated users"
  on hiring_requests for select
  to authenticated
  using (true);

create policy "Allow insert hiring_requests for authenticated users"
  on hiring_requests for insert
  to authenticated
  with check (true);

create policy "Allow update hiring_requests for authenticated users"
  on hiring_requests for update
  to authenticated
  using (true);

-- Enable realtime safely
do $$
begin
  if not exists (
    select 1 from pg_publication_tables 
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'hiring_requests'
  ) then
    alter publication supabase_realtime add table hiring_requests;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 076/210  20260828113000_add_branch_to_training_courses
-- -----------------------------------------------------------------------------
-- Add branch_id to training_courses to distinguish Global/Admin courses from Branch-specific courses
alter table training_courses add column if not exists branch_id uuid references branches(id) on delete set null;

create index if not exists idx_training_courses_branch_id on training_courses(branch_id);

-- -----------------------------------------------------------------------------
-- 077/210  20260828113500_add_branch_to_disciplinary_records
-- -----------------------------------------------------------------------------
-- Add branch_id to disciplinary_records table
alter table disciplinary_records add column if not exists branch_id uuid references branches(id) on delete set null;

create index if not exists idx_disciplinary_records_branch_id on disciplinary_records(branch_id);

-- Backfill branch_id from employees for existing records
update disciplinary_records d
set branch_id = e.branch_id
from employees e
where d.employee_id = e.id and d.branch_id is null and e.branch_id is not null;

-- -----------------------------------------------------------------------------
-- 078/210  20260828114000_add_branch_payroll_policies_and_scoping
-- -----------------------------------------------------------------------------
-- Add branch_id to payroll_runs and payroll_records
alter table payroll_runs add column if not exists branch_id uuid references branches(id) on delete set null;
alter table payroll_records add column if not exists branch_id uuid references branches(id) on delete set null;

create index if not exists idx_payroll_runs_branch_id on payroll_runs(branch_id);
create index if not exists idx_payroll_records_branch_id on payroll_records(branch_id);

-- Backfill branch_id on payroll_records from employees
update payroll_records p
set branch_id = e.branch_id
from employees e
where p.employee_id = e.id and p.branch_id is null and e.branch_id is not null;

-- Create branch_payroll_policies table for branch-specific payroll configuration and policy rules
create table if not exists branch_payroll_policies (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade unique,
  pay_cycle text not null default 'monthly' check (pay_cycle in ('monthly','bi-weekly','semi-monthly','weekly')),
  pay_day int not null default 28 check (pay_day between 1 and 31),
  cutoff_day int not null default 25 check (cutoff_day between 1 and 31),
  overtime_rate numeric(4,2) not null default 1.50,
  tax_rate numeric(4,2) not null default 5.00,
  social_security_rate numeric(4,2) not null default 4.00,
  health_insurance_rate numeric(4,2) not null default 2.00,
  currency text not null default 'USD',
  disbursement_method text not null default 'bank_transfer' check (disbursement_method in ('bank_transfer','cash','cheque','direct_deposit')),
  bank_name text,
  bank_account_number text,
  requires_two_tier_approval boolean not null default true,
  auto_calculate_overtime boolean not null default true,
  auto_deduct_late_penalties boolean not null default false,
  policy_notes text,
  updated_by text,
  updated_at timestamptz not null default now()
);

create index if not exists idx_branch_payroll_policies_branch_id on branch_payroll_policies(branch_id);

-- Enable RLS
alter table branch_payroll_policies enable row level security;

drop policy if exists "Allow read branch_payroll_policies for authenticated" on branch_payroll_policies;
drop policy if exists "Allow insert branch_payroll_policies for authenticated" on branch_payroll_policies;
drop policy if exists "Allow update branch_payroll_policies for authenticated" on branch_payroll_policies;

create policy "Allow read branch_payroll_policies for authenticated"
  on branch_payroll_policies for select
  to authenticated
  using (true);

create policy "Allow insert branch_payroll_policies for authenticated"
  on branch_payroll_policies for insert
  to authenticated
  with check (true);

create policy "Allow update branch_payroll_policies for authenticated"
  on branch_payroll_policies for update
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 079/210  20260828115500_add_branch_finance_policies
-- -----------------------------------------------------------------------------
-- Create branch_finance_policies table
create table if not exists branch_finance_policies (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches(id) on delete cascade unique,
  monthly_budget_limit numeric(14,2) not null default 50000.00,
  auto_approve_threshold numeric(12,2) not null default 100.00,
  receipt_required_above numeric(12,2) not null default 25.00,
  currency text not null default 'USD',
  require_two_approvers_above numeric(12,2) not null default 500.00,
  allowed_categories text[] not null default array['Travel','Meals','Office Supplies','Software','Equipment','Training','Utilities','Marketing','Other'],
  policy_notes text,
  updated_by text,
  updated_at timestamptz not null default now()
);

create index if not exists idx_branch_finance_policies_branch_id on branch_finance_policies(branch_id);

-- Enable RLS
alter table branch_finance_policies enable row level security;

drop policy if exists "Allow read branch_finance_policies for authenticated" on branch_finance_policies;
drop policy if exists "Allow insert branch_finance_policies for authenticated" on branch_finance_policies;
drop policy if exists "Allow update branch_finance_policies for authenticated" on branch_finance_policies;

create policy "Allow read branch_finance_policies for authenticated"
  on branch_finance_policies for select
  to authenticated
  using (true);

create policy "Allow insert branch_finance_policies for authenticated"
  on branch_finance_policies for insert
  to authenticated
  with check (true);

create policy "Allow update branch_finance_policies for authenticated"
  on branch_finance_policies for update
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 080/210  20260828120500_add_branch_to_it_tickets
-- -----------------------------------------------------------------------------
-- Add branch_id to it_tickets table
alter table it_tickets add column if not exists branch_id uuid references branches(id) on delete set null;

create index if not exists idx_it_tickets_branch_id on it_tickets(branch_id);

-- -----------------------------------------------------------------------------
-- 081/210  20260828130000_add_checkin_branch_to_attendance
-- -----------------------------------------------------------------------------
-- Work locations: physical sites within a branch.
-- One branch can have many work locations (e.g. "Head Office", "Kandal Factory").
-- Employees can be assigned a default work location.
-- Attendance records track which site the employee was at on a given day.

-- 1. Remove the old checkin_branch_id column that was added by the previous
--    migration, so we start clean with the proper work_locations design.
alter table attendance_records
  drop column if exists checkin_branch_id;

-- 2. Create the work_locations table.
create table if not exists work_locations (
  id          uuid primary key default gen_random_uuid(),
  branch_id   uuid not null references branches(id) on delete cascade,
  name        text not null,
  description text,
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create index if not exists work_locations_branch_id_idx on work_locations (branch_id);

-- RLS
alter table work_locations enable row level security;

-- All authenticated users can read work_locations
create policy "work_locations_select" on work_locations
  for select to authenticated using (deleted_at is null);

-- Only admins / service role can insert/update/delete (managed via Supabase dashboard or seed)
create policy "work_locations_insert" on work_locations
  for insert to authenticated
  with check (
    exists (
      select 1 from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
        and (ar.is_admin = true or ar.name ilike '%admin%' or ar.name ilike '%manager%')
    )
  );

create policy "work_locations_update" on work_locations
  for update to authenticated
  using (
    exists (
      select 1 from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
        and (ar.is_admin = true or ar.name ilike '%admin%' or ar.name ilike '%manager%')
    )
  );

-- 3. Add default work location to employees.
alter table employees
  add column if not exists default_work_location_id uuid references work_locations(id) on delete set null;

-- 4. Add work_location_id to attendance_records.
alter table attendance_records
  add column if not exists work_location_id uuid references work_locations(id) on delete set null;

create index if not exists attendance_records_work_location_id_idx
  on attendance_records (work_location_id);

-- -----------------------------------------------------------------------------
-- 082/210  20260828140000_seed_work_locations
-- -----------------------------------------------------------------------------
-- Seed work_locations for all active branches.
-- Run this in the Supabase Dashboard → SQL Editor.
-- Each branch gets a default "Head Office" location.
-- Add more rows per branch as needed (e.g. Factory, Warehouse).

insert into work_locations (branch_id, name, description, is_default)
select
  id as branch_id,
  'Head Office'    as name,
  'Main head office location' as description,
  true             as is_default
from branches
where deleted_at is null
  and status = 'active'
on conflict do nothing;

-- Example: add a second site for a specific branch by name:
-- insert into work_locations (branch_id, name, description, is_default)
-- select id, 'Kandal Factory', 'Manufacturing facility', false
-- from branches where name = 'Phnom Penh HQ' and deleted_at is null;

-- Verify what was inserted:
select wl.name, wl.is_default, b.name as branch_name
from work_locations wl
join branches b on b.id = wl.branch_id
where wl.deleted_at is null
order by b.name, wl.is_default desc;

-- -----------------------------------------------------------------------------
-- 083/210  20260828150000_fix_work_locations_rls
-- -----------------------------------------------------------------------------
-- Strict Branch Scoping & RLS for work_locations
-- 1. Helper function to get current user's branch_id
create or replace function public.get_my_branch_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select e.branch_id
  from employees e
  where lower(e.email) = lower(auth.jwt() ->> 'email')
    and e.deleted_at is null
  limit 1;
$$;

grant execute on function public.get_my_branch_id() to authenticated;

-- 2. Enable RLS
alter table work_locations enable row level security;

-- 3. Drop previous policies
drop policy if exists "work_locations_select" on work_locations;
drop policy if exists "work_locations_insert" on work_locations;
drop policy if exists "work_locations_update" on work_locations;
drop policy if exists "work_locations_delete" on work_locations;
drop policy if exists "Allow read work_locations for authenticated" on work_locations;
drop policy if exists "Allow insert work_locations for authenticated" on work_locations;
drop policy if exists "Allow update work_locations for authenticated" on work_locations;
drop policy if exists "Allow delete work_locations for authenticated" on work_locations;

-- 4. SELECT: All authenticated users can read (app queries filter deleted_at is null)
-- (true) is required so PostgREST's UPDATE ... RETURNING can return soft-deleted rows without 42501
create policy "work_locations_select" on work_locations
  for select to authenticated
  using (true);

-- 5. INSERT: Super Admin can create for any branch; Branch Admin ONLY for their own branch
create policy "work_locations_insert" on work_locations
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (
      public.is_branch_admin()
      and branch_id = public.get_my_branch_id()
    )
  );

-- 6. UPDATE: Super Admin can update/delete any; Branch Admin ONLY for their own branch
create policy "work_locations_update" on work_locations
  for update to authenticated
  using (
    public.is_super_admin()
    or (
      public.is_branch_admin()
      and branch_id = public.get_my_branch_id()
    )
  )
  with check (
    public.is_super_admin()
    or (
      public.is_branch_admin()
      and branch_id = public.get_my_branch_id()
    )
  );

-- 7. DELETE: Super Admin can delete any; Branch Admin ONLY for their own branch
create policy "work_locations_delete" on work_locations
  for delete to authenticated
  using (
    public.is_super_admin()
    or (
      public.is_branch_admin()
      and branch_id = public.get_my_branch_id()
    )
  );

-- 8. Verify the policies
select policyname, cmd, qual, with_check
from pg_policies
where tablename = 'work_locations'
order by policyname;

-- -----------------------------------------------------------------------------
-- 084/210  20260828160000_cascade_branch_soft_delete
-- -----------------------------------------------------------------------------
-- Automatically cascade branch soft-deletion & restoration to employees, user role assignments, and work locations

create or replace function public.handle_branch_soft_delete_cascade()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 1. When branch is deleted (moved to Recycle Bin)
  if (new.deleted_at is not null and old.deleted_at is null) then
    -- Cascade soft-delete employees in this branch
    update employees
    set deleted_at = new.deleted_at,
        deleted_by = new.deleted_by,
        status = 'inactive'
    where branch_id = new.id
      and deleted_at is null;

    -- Cascade soft-delete user role assignments (deactivates their login access)
    update user_role_assignments
    set deleted_at = new.deleted_at,
        deleted_by = new.deleted_by
    where email in (
      select lower(email) from employees where branch_id = new.id
    )
    and deleted_at is null;

    -- Cascade soft-delete work locations
    update work_locations
    set deleted_at = new.deleted_at
    where branch_id = new.id
      and deleted_at is null;

  -- 2. When branch is restored from Recycle Bin
  elsif (new.deleted_at is null and old.deleted_at is not null) then
    -- Restore employees that were deleted with the branch
    update employees
    set deleted_at = null,
        deleted_by = null,
        status = 'active'
    where branch_id = new.id
      and deleted_at = old.deleted_at;

    -- Restore user role assignments
    update user_role_assignments
    set deleted_at = null,
        deleted_by = null
    where email in (
      select lower(email) from employees where branch_id = new.id
    )
    and deleted_at = old.deleted_at;

    -- Restore work locations
    update work_locations
    set deleted_at = null
    where branch_id = new.id
      and deleted_at = old.deleted_at;
  end if;

  return new;
end;
$$;

-- Drop trigger if already exists and recreate
drop trigger if exists trg_branch_soft_delete_cascade on branches;

create trigger trg_branch_soft_delete_cascade
after update of deleted_at on branches
for each row
execute function public.handle_branch_soft_delete_cascade();

-- -----------------------------------------------------------------------------
-- 085/210  20260828170000_partial_unique_indexes_for_soft_delete
-- -----------------------------------------------------------------------------
-- 1. Deduplicate user_role_assignments where deleted_at is null before creating the index
-- Keeps the most recently updated or user_id-linked row for each email
delete from user_role_assignments a
using user_role_assignments b
where lower(trim(a.email)) = lower(trim(b.email))
  and a.deleted_at is null
  and b.deleted_at is null
  and (
    -- If one has user_id and the other does not, delete the one without user_id
    (a.user_id is null and b.user_id is not null)
    -- Or if both have or don't have user_id, keep the higher id (newer row)
    or (
      ((a.user_id is not null and b.user_id is not null) or (a.user_id is null and b.user_id is null))
      and a.id < b.id
    )
  );

-- 2. Deduplicate employees where deleted_at is null (if any duplicates exist)
delete from employees a
using employees b
where lower(trim(a.email)) = lower(trim(b.email))
  and a.deleted_at is null
  and b.deleted_at is null
  and a.id < b.id;

-- 3. Employees partial unique index
alter table employees drop constraint if exists employees_email_key;
drop index if exists employees_email_unique_idx;
create unique index if not exists employees_email_unique_idx on employees (lower(trim(email))) where deleted_at is null;

-- 4. User Role Assignments partial unique index
alter table user_role_assignments drop constraint if exists user_role_assignments_email_key;
drop index if exists user_role_assignments_email_unique_idx;
create unique index if not exists user_role_assignments_email_unique_idx on user_role_assignments (lower(trim(email))) where deleted_at is null;

-- -----------------------------------------------------------------------------
-- 086/210  20260830120000_meeting_rooms_admin_policy
-- -----------------------------------------------------------------------------
-- Allow authenticated users to manage meeting rooms
alter table meeting_rooms enable row level security;

drop policy if exists "meeting_rooms_select" on meeting_rooms;
create policy "meeting_rooms_select" on meeting_rooms for select to authenticated using (true);

drop policy if exists "meeting_rooms_insert" on meeting_rooms;
create policy "meeting_rooms_insert" on meeting_rooms for insert to authenticated with check (
  true
);

drop policy if exists "meeting_rooms_update" on meeting_rooms;
create policy "meeting_rooms_update" on meeting_rooms for update to authenticated using (
  true
);

drop policy if exists "meeting_rooms_delete" on meeting_rooms;
create policy "meeting_rooms_delete" on meeting_rooms for delete to authenticated using (
  true
);

-- -----------------------------------------------------------------------------
-- 087/210  20260831090000_allow_branch_admin_edit_roles
-- -----------------------------------------------------------------------------
-- Allow Branch Admins to insert and update non-admin roles in app_roles

drop policy if exists "app_roles_admin_update" on app_roles;
create policy "app_roles_admin_update" on app_roles for update to authenticated
  using (
    public.is_super_admin()
    or (public.is_branch_admin() and is_admin = false and name != 'Super Admin')
  )
  with check (
    public.is_super_admin()
    or (public.is_branch_admin() and is_admin = false and name != 'Super Admin')
  );

drop policy if exists "app_roles_admin_insert" on app_roles;
create policy "app_roles_admin_insert" on app_roles for insert to authenticated
  with check (
    public.is_super_admin()
    or (public.is_branch_admin() and is_admin = false and name != 'Super Admin')
  );

-- -----------------------------------------------------------------------------
-- 088/210  20260831100000_multi_stage_hiring_requests
-- -----------------------------------------------------------------------------
-- 4-Stage Hiring Requisition Pipeline & Permissions
-- 1. Add multi-stage columns to hiring_requests
alter table hiring_requests
  add column if not exists branch_approved_by text,
  add column if not exists branch_approved_at timestamptz,
  add column if not exists hr_reviewed_by text,
  add column if not exists hr_reviewed_at timestamptz,
  add column if not exists hr_admin_approved_by text,
  add column if not exists hr_admin_approved_at timestamptz,
  add column if not exists chairman_approved_by text,
  add column if not exists chairman_approved_at timestamptz,
  add column if not exists hr_assigned_to_id uuid references employees(id) on delete set null,
  add column if not exists hr_assigned_to_name text;

-- 2. Drop and update status check constraint for 4-stage workflow
alter table hiring_requests drop constraint if exists hiring_requests_status_check;
alter table hiring_requests add constraint hiring_requests_status_check 
  check (status in (
    'pending', 
    'pending_branch_review', 
    'pending_hr_review', 
    'pending_hr_admin_review', 
    'pending_chairman_review', 
    'approved', 
    'rejected', 
    'fulfilled'
  ));

-- 3. Add approval action permissions to app_roles
alter table app_roles
  add column if not exists hiring_requests_branch_approve boolean not null default false,
  add column if not exists hiring_requests_hr_review boolean not null default false,
  add column if not exists hiring_requests_hr_admin_approve boolean not null default false,
  add column if not exists hiring_requests_chairman_approve boolean not null default false;

-- 4. Enable permissions for standard roles
update app_roles set hiring_requests_branch_approve = true where name in ('Branch Admin', 'Branch Manager', 'CEO', 'Chairman', 'Super Admin');
update app_roles set hiring_requests_hr_review = true where name in ('HR Staff', 'HR Manager', 'Super Admin', 'Branch Admin');
update app_roles set hiring_requests_hr_admin_approve = true where name in ('HR Manager', 'Branch Admin', 'Super Admin', 'CEO', 'Chairman');
update app_roles set hiring_requests_chairman_approve = true where name in ('Chairman', 'Chairwoman', 'Super Admin', 'CEO');

-- -----------------------------------------------------------------------------
-- 089/210  20260831140000_add_candidate_documents
-- -----------------------------------------------------------------------------
-- Add documents jsonb column to candidates table to support multiple attachments stored in AWS S3.
alter table if exists candidates
  add column if not exists documents jsonb default '[]'::jsonb;

-- -----------------------------------------------------------------------------
-- 090/210  20260831150000_add_branch_to_meeting_rooms
-- -----------------------------------------------------------------------------
-- Add branch_id, deleted_at, and amenities to meeting_rooms table
-- This allows each branch to have its own unique set of meeting rooms.

ALTER TABLE IF EXISTS public.meeting_rooms
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS amenities text[] DEFAULT '{}'::text[];

-- Create an index on branch_id for faster queries
CREATE INDEX IF NOT EXISTS idx_meeting_rooms_branch_id ON public.meeting_rooms(branch_id);

-- Update RLS policies to allow insert/update/delete for authorized users
DROP POLICY IF EXISTS "meeting_rooms_insert" ON public.meeting_rooms;
CREATE POLICY "meeting_rooms_insert" ON public.meeting_rooms
  FOR INSERT TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "meeting_rooms_update" ON public.meeting_rooms;
CREATE POLICY "meeting_rooms_update" ON public.meeting_rooms
  FOR UPDATE TO authenticated
  USING (true);

DROP POLICY IF EXISTS "meeting_rooms_delete" ON public.meeting_rooms;
CREATE POLICY "meeting_rooms_delete" ON public.meeting_rooms
  FOR DELETE TO authenticated
  USING (true);

-- -----------------------------------------------------------------------------
-- 091/210  20260831163000_add_schedule_to_training_courses
-- -----------------------------------------------------------------------------
-- Add schedule and session fields to training_courses
alter table training_courses add column if not exists scheduled_date date;
alter table training_courses add column if not exists start_time text;
alter table training_courses add column if not exists end_time text;
alter table training_courses add column if not exists location text;
alter table training_courses add column if not exists created_by_name text;

create index if not exists idx_training_courses_scheduled_date on training_courses(scheduled_date);

-- -----------------------------------------------------------------------------
-- 092/210  20260901000000_zkteco_biometric_attendance
-- -----------------------------------------------------------------------------
-- Migration: Add ZKTeco Biometric Fingerprint Integration
-- Description: Adds biometric_user_id to employees, biometric_devices registry, and biometric_raw_logs

-- 1. Add biometric_user_id to employees if not exists
ALTER TABLE public.employees 
ADD COLUMN IF NOT EXISTS biometric_user_id text;

CREATE INDEX IF NOT EXISTS idx_employees_biometric_user_id 
ON public.employees (biometric_user_id);

-- 2. Biometric Devices Registry Table
CREATE TABLE IF NOT EXISTS public.biometric_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  work_location_id uuid REFERENCES public.work_locations(id) ON DELETE SET NULL,
  device_name text NOT NULL,
  device_serial text UNIQUE NOT NULL,
  device_ip text,
  device_port int DEFAULT 4370,
  device_model text,
  firmware_version text,
  user_count int DEFAULT 0,
  fingerprint_count int DEFAULT 0,
  log_count int DEFAULT 0,
  status text DEFAULT 'online' CHECK (status IN ('online', 'offline', 'error')),
  last_sync_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 3. Biometric Raw Punch Logs Table (for hardware audit trail)
CREATE TABLE IF NOT EXISTS public.biometric_raw_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_serial text NOT NULL,
  biometric_user_id text NOT NULL,
  punch_time timestamptz NOT NULL,
  punch_state int DEFAULT 0, -- 0: Check-In, 1: Check-Out, 2: Break-Out, 3: Break-In, 4: Overtime-In, 5: Overtime-Out
  verify_type int DEFAULT 1, -- 1: Fingerprint, 2: Password, 3: Card, 15: Face
  processed boolean DEFAULT false,
  attendance_record_id uuid REFERENCES public.attendance_records(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_biometric_raw_logs_user_time 
ON public.biometric_raw_logs (biometric_user_id, punch_time);

-- 4. Enable RLS
ALTER TABLE public.biometric_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biometric_raw_logs ENABLE ROW LEVEL SECURITY;

-- 5. Policies
DROP POLICY IF EXISTS "biometric_devices_admin_read" ON public.biometric_devices;
CREATE POLICY "biometric_devices_admin_read" ON public.biometric_devices
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "biometric_devices_admin_modify" ON public.biometric_devices;
CREATE POLICY "biometric_devices_admin_modify" ON public.biometric_devices
  FOR ALL TO authenticated USING (
    public.is_super_admin() OR public.is_branch_admin()
  );

DROP POLICY IF EXISTS "biometric_raw_logs_admin_read" ON public.biometric_raw_logs;
CREATE POLICY "biometric_raw_logs_admin_read" ON public.biometric_raw_logs
  FOR SELECT TO authenticated USING (true);

-- -----------------------------------------------------------------------------
-- 093/210  20260901010000_multi_session_attendance
-- -----------------------------------------------------------------------------
-- Migration: 4-Punch Multi-Session Attendance & Branch Site Schedules
-- Supports 2 check-ins & 2 check-outs per day (Morning + Afternoon sessions)

-- 1. Add break punch columns to attendance_records
ALTER TABLE public.attendance_records
ADD COLUMN IF NOT EXISTS break_out time,
ADD COLUMN IF NOT EXISTS break_in time;

-- 2. Add customizable schedule & GPS geofence to work_locations (branch sites like Kampong Thom)
ALTER TABLE public.work_locations
ADD COLUMN IF NOT EXISTS work_start_time time DEFAULT '07:30:00',
ADD COLUMN IF NOT EXISTS break_start_time time DEFAULT '11:30:00',
ADD COLUMN IF NOT EXISTS break_end_time time DEFAULT '13:00:00',
ADD COLUMN IF NOT EXISTS work_end_time time DEFAULT '17:00:00',
ADD COLUMN IF NOT EXISTS is_four_punch_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS latitude double precision,
ADD COLUMN IF NOT EXISTS longitude double precision,
ADD COLUMN IF NOT EXISTS geofence_radius_m int DEFAULT 100;

-- 3. Add / update Pinex Agro Kampong Thom site
DO $$
DECLARE
  pinex_branch_id uuid;
BEGIN
  SELECT id INTO pinex_branch_id 
  FROM public.branches 
  WHERE name ILIKE '%Pinex Agro%' AND deleted_at IS NULL 
  LIMIT 1;

  IF pinex_branch_id IS NOT NULL THEN
    INSERT INTO public.work_locations (
      branch_id,
      name,
      description,
      is_default,
      work_start_time,
      break_start_time,
      break_end_time,
      work_end_time,
      is_four_punch_enabled,
      latitude,
      longitude,
      geofence_radius_m
    ) VALUES (
      pinex_branch_id,
      'Kampong Thom Site',
      'Kampong Thom Province, Cambodia',
      false,
      '07:30:00',
      '11:30:00',
      '13:00:00',
      '17:00:00',
      true,
      12.7111,
      104.8887,
      100
    )
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 094/210  20260901020000_update_kampong_thom_coordinates
-- -----------------------------------------------------------------------------
-- Migration: Ensure Work Locations have GPS coordinates and geofence
ALTER TABLE public.work_locations
ADD COLUMN IF NOT EXISTS latitude double precision,
ADD COLUMN IF NOT EXISTS longitude double precision,
ADD COLUMN IF NOT EXISTS geofence_radius_m int DEFAULT 100;

-- Update Kampong Thom site coordinates
UPDATE public.work_locations
SET 
  latitude = 12.7111,
  longitude = 104.8887,
  geofence_radius_m = 100
WHERE (name ILIKE '%Kampong Thom%' OR description ILIKE '%Kampong Thom%')
  AND (latitude IS NULL OR longitude IS NULL);

-- Also ensure any site without coordinates inherits default branch coordinates or 100m geofence
UPDATE public.work_locations wl
SET 
  latitude = b.latitude,
  longitude = b.longitude,
  geofence_radius_m = COALESCE(b.geofence_radius_m, 100)
FROM public.branches b
WHERE wl.branch_id = b.id
  AND wl.latitude IS NULL
  AND b.latitude IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 095/210  20260903000000_biometric_device_commands
-- -----------------------------------------------------------------------------
-- Migration: Create biometric_device_commands table for queuing ADMS commands to ZKTeco terminals
CREATE TABLE IF NOT EXISTS public.biometric_device_commands (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  device_serial text NOT NULL,
  command text NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending, sent, success, failed
  created_at timestamptz DEFAULT now(),
  sent_at timestamptz,
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_biometric_device_commands_device ON public.biometric_device_commands (device_serial, status);

ALTER TABLE public.biometric_device_commands ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow service role full access to biometric_device_commands') THEN
    CREATE POLICY "Allow service role full access to biometric_device_commands" ON public.biometric_device_commands
      FOR ALL TO service_role USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated read biometric_device_commands') THEN
    CREATE POLICY "Allow authenticated read biometric_device_commands" ON public.biometric_device_commands
      FOR SELECT TO authenticated USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Allow authenticated insert biometric_device_commands') THEN
    CREATE POLICY "Allow authenticated insert biometric_device_commands" ON public.biometric_device_commands
      FOR INSERT TO authenticated WITH CHECK (true);
  END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 096/210  20260904080000_branch_late_and_early_grace_minutes
-- -----------------------------------------------------------------------------
-- Migration: Add late_grace_minutes and early_leave_grace_minutes to branches and work_locations
-- Allows Branch Admins and Super Admins to configure grace minutes per branch / site.

ALTER TABLE public.branches
ADD COLUMN IF NOT EXISTS late_grace_minutes integer DEFAULT 15,
ADD COLUMN IF NOT EXISTS early_leave_grace_minutes integer DEFAULT 15;

ALTER TABLE public.work_locations
ADD COLUMN IF NOT EXISTS late_grace_minutes integer DEFAULT 15,
ADD COLUMN IF NOT EXISTS early_leave_grace_minutes integer DEFAULT 15;

-- -----------------------------------------------------------------------------
-- 097/210  20260904090000_make_employee_email_optional
-- -----------------------------------------------------------------------------
-- Make email optional in employees table for biometric / field staff who have no email or system accounts
ALTER TABLE public.employees ALTER COLUMN email DROP NOT NULL;

-- Recreate unique index on email to only enforce uniqueness when email IS NOT NULL
DROP INDEX IF EXISTS employees_email_unique_idx;
CREATE UNIQUE INDEX employees_email_unique_idx 
  ON public.employees (lower(trim(email))) 
  WHERE email IS NOT NULL AND deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- 098/210  20260904100000_add_morning_attendance_windows
-- -----------------------------------------------------------------------------
-- Migration: Add morning attendance scan windows for branch & work_site management
-- Allows Branch Admin and Super Admin to configure check-in (e.g. 06:00 - 09:00) 
-- and check-out (e.g. 10:00 - 12:00) windows.

ALTER TABLE public.work_locations
  ADD COLUMN IF NOT EXISTS morning_check_in_start time without time zone DEFAULT '06:00:00',
  ADD COLUMN IF NOT EXISTS morning_check_in_end time without time zone DEFAULT '09:00:00',
  ADD COLUMN IF NOT EXISTS morning_check_out_start time without time zone DEFAULT '10:00:00',
  ADD COLUMN IF NOT EXISTS morning_check_out_end time without time zone DEFAULT '12:00:00';

ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS morning_check_in_start time without time zone DEFAULT '06:00:00',
  ADD COLUMN IF NOT EXISTS morning_check_in_end time without time zone DEFAULT '09:00:00',
  ADD COLUMN IF NOT EXISTS morning_check_out_start time without time zone DEFAULT '10:00:00',
  ADD COLUMN IF NOT EXISTS morning_check_out_end time without time zone DEFAULT '12:00:00';

-- Add default company-wide settings if not exists
INSERT INTO public.system_settings (key, value, type)
VALUES 
  ('morning_check_in_start', '06:00', 'time'),
  ('morning_check_in_end', '09:00', 'time'),
  ('morning_check_out_start', '10:00', 'time'),
  ('morning_check_out_end', '12:00', 'time')
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 099/210  20260904110000_add_afternoon_attendance_windows
-- -----------------------------------------------------------------------------
-- Migration: Add afternoon attendance scan windows for branch & work_site management
-- Allows Branch Admin and Super Admin to configure afternoon check-in (e.g. 12:00 - 14:00) 
-- and afternoon check-out (e.g. 16:00 - 18:00) windows.

ALTER TABLE public.work_locations
  ADD COLUMN IF NOT EXISTS afternoon_check_in_start time without time zone DEFAULT '12:00:00',
  ADD COLUMN IF NOT EXISTS afternoon_check_in_end time without time zone DEFAULT '14:00:00',
  ADD COLUMN IF NOT EXISTS afternoon_check_out_start time without time zone DEFAULT '16:00:00',
  ADD COLUMN IF NOT EXISTS afternoon_check_out_end time without time zone DEFAULT '18:00:00';

ALTER TABLE public.branches
  ADD COLUMN IF NOT EXISTS afternoon_check_in_start time without time zone DEFAULT '12:00:00',
  ADD COLUMN IF NOT EXISTS afternoon_check_in_end time without time zone DEFAULT '14:00:00',
  ADD COLUMN IF NOT EXISTS afternoon_check_out_start time without time zone DEFAULT '16:00:00',
  ADD COLUMN IF NOT EXISTS afternoon_check_out_end time without time zone DEFAULT '18:00:00';

-- Add default company-wide settings if not exists
INSERT INTO public.system_settings (key, value, type)
VALUES 
  ('afternoon_check_in_start', '12:00', 'time'),
  ('afternoon_check_in_end', '14:00', 'time'),
  ('afternoon_check_out_start', '16:00', 'time'),
  ('afternoon_check_out_end', '18:00', 'time')
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 100/210  20260909100000_scope_roles_to_bu_and_sites
-- -----------------------------------------------------------------------------
-- Migration: Scope Role Permissions to BU and BU Sites
-- Allows each Business Unit (branch) and BU Site (work_location) to have its own unique roles and permissions.
-- Super Admin can manage all roles; BU Admin can adjust roles inside their own BU.

-- 1. Helper function to get current user's branch_id
create or replace function public.get_my_branch_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select e.branch_id
  from employees e
  where (
    (e.email is not null and lower(e.email) = lower(auth.jwt() ->> 'email'))
    or exists (
      select 1 from user_role_assignments ura
      where ura.user_id = auth.uid()
        and ura.deleted_at is null
        and (
          (e.email is not null and lower(e.email) = lower(ura.email))
          or (e.phone is not null and ura.email like concat('%', e.phone, '%'))
        )
    )
  )
  and e.deleted_at is null
  limit 1;
$$;

grant execute on function public.get_my_branch_id() to authenticated;

-- 2. Add branch_id and work_location_id to app_roles
alter table public.app_roles
  add column if not exists branch_id uuid references public.branches(id) on delete cascade,
  add column if not exists work_location_id uuid references public.work_locations(id) on delete cascade;

create index if not exists idx_app_roles_branch_id on public.app_roles (branch_id);
create index if not exists idx_app_roles_work_location_id on public.app_roles (work_location_id);

-- 3. Relax global unique constraint on role name so different BUs can have roles with the same name
alter table public.app_roles drop constraint if exists app_roles_name_key;

-- 4. Partial unique indexes:
-- Unique name for global roles (where both branch_id and work_location_id are null)
create unique index if not exists app_roles_global_name_unique
  on public.app_roles (lower(trim(name)))
  where branch_id is null and work_location_id is null;

-- Unique name per BU (when scoped to a BU across all its sites)
create unique index if not exists app_roles_branch_name_unique
  on public.app_roles (lower(trim(name)), branch_id)
  where work_location_id is null and branch_id is not null;

-- Unique name per BU site
create unique index if not exists app_roles_site_name_unique
  on public.app_roles (lower(trim(name)), work_location_id)
  where work_location_id is not null;

-- 5. Enable and update Row Level Security (RLS) on app_roles
alter table public.app_roles enable row level security;

drop policy if exists "app_roles_select" on public.app_roles;
drop policy if exists "app_roles_admin_insert" on public.app_roles;
drop policy if exists "app_roles_admin_update" on public.app_roles;
drop policy if exists "app_roles_admin_delete" on public.app_roles;
drop policy if exists "authenticated_full_access" on public.app_roles;

-- SELECT: Super Admin can read all roles; BU Admins & Employees can read Global roles or roles in their own branch
create policy "app_roles_select" on public.app_roles
  for select to authenticated
  using (
    public.is_super_admin()
    or branch_id is null
    or branch_id = public.get_my_branch_id()
  );

-- INSERT: Super Admin can insert for any BU or Global; BU Admin can insert ONLY for their own branch
create policy "app_roles_admin_insert" on public.app_roles
  for insert to authenticated
  with check (
    public.is_super_admin()
    or (
      public.is_branch_admin()
      and is_admin = false
      and name != 'Super Admin'
      and branch_id is not null
      and branch_id = public.get_my_branch_id()
    )
  );

-- UPDATE: Super Admin can update any role; BU Admin can update ONLY non-super roles in their own branch
create policy "app_roles_admin_update" on public.app_roles
  for update to authenticated
  using (
    public.is_super_admin()
    or (
      public.is_branch_admin()
      and is_admin = false
      and name != 'Super Admin'
      and branch_id is not null
      and branch_id = public.get_my_branch_id()
    )
  )
  with check (
    public.is_super_admin()
    or (
      public.is_branch_admin()
      and is_admin = false
      and name != 'Super Admin'
      and branch_id is not null
      and branch_id = public.get_my_branch_id()
    )
  );

-- DELETE: Super Admin can delete non-super roles; BU Admin can delete ONLY roles in their own branch
create policy "app_roles_admin_delete" on public.app_roles
  for delete to authenticated
  using (
    (public.is_super_admin() and is_admin = false and name != 'Super Admin')
    or (
      public.is_branch_admin()
      and is_admin = false
      and name != 'Super Admin'
      and branch_id is not null
      and branch_id = public.get_my_branch_id()
    )
  );

-- -----------------------------------------------------------------------------
-- 101/210  20260909110000_expand_is_branch_admin_function
-- -----------------------------------------------------------------------------
-- Migration: Expand is_branch_admin function to recognize any BU Admin role
-- Eliminates hardcoded 'Branch Admin' string check so roles named 'BU CEO Admin', 'BU Admin',
-- or any custom BU administrative role are properly recognized as branch administrators.

CREATE OR REPLACE FUNCTION public.is_branch_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select exists (
    select 1
    from user_role_assignments ura
    join app_roles ar on ar.id = ura.role_id
    where (ura.user_id = auth.uid() or lower(ura.email) = lower(auth.jwt() ->> 'email'))
      and (
        ar.is_admin = true
        or ar.name = 'Super Admin'
        or ar.name ILIKE '%branch%admin%'
        or ar.name ILIKE '%bu%admin%'
        or ar.name ILIKE '%bu%ceo%'
        or 'admin' = ANY(ar.allowed_modules)
      )
      and ura.deleted_at is null
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_branch_admin() TO authenticated;

-- -----------------------------------------------------------------------------
-- 102/210  20260909120000_fix_branch_admin_ura_select_policy
-- -----------------------------------------------------------------------------
-- Migration: Fix Branch Admin user_role_assignments RLS policy and get_my_branch_id for Phone Users
-- Ensures BU Admins and BU CEO Admins can view and manage all users within their Business Unit,
-- including phone login accounts and accounts with empty string phone fields.

-- 1. Update get_my_branch_id() to safely match phone users and avoid empty strings
CREATE OR REPLACE FUNCTION public.get_my_branch_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT e.branch_id
  FROM employees e
  WHERE (
    (e.email IS NOT NULL AND trim(e.email) <> '' AND lower(trim(e.email)) = lower(trim(auth.jwt() ->> 'email')))
    OR EXISTS (
      SELECT 1 FROM user_role_assignments ura
      WHERE ura.user_id = auth.uid()
        AND ura.deleted_at IS NULL
        AND (
          (e.email IS NOT NULL AND trim(e.email) <> '' AND lower(trim(e.email)) = lower(trim(ura.email)))
          OR (
            length(regexp_replace(coalesce(e.phone, ''), '\D', '', 'g')) >= 6
            AND length(regexp_replace(coalesce(split_part(ura.email, '@', 1), ''), '\D', '', 'g')) >= 6
            AND (
              regexp_replace(split_part(ura.email, '@', 1), '\D', '', 'g') = regexp_replace(e.phone, '\D', '', 'g')
              OR (
                ura.email LIKE '%@phone.hrmsystem.local'
                AND (
                  regexp_replace(split_part(ura.email, '@', 1), '\D', '', 'g') LIKE concat('%', regexp_replace(e.phone, '\D', '', 'g'))
                  OR regexp_replace(e.phone, '\D', '', 'g') LIKE concat('%', regexp_replace(split_part(ura.email, '@', 1), '\D', '', 'g'))
                )
              )
            )
          )
        )
    )
    OR (
      length(regexp_replace(coalesce(e.phone, ''), '\D', '', 'g')) >= 6
      AND length(regexp_replace(coalesce(split_part(auth.jwt() ->> 'email', '@', 1), ''), '\D', '', 'g')) >= 6
      AND (
        regexp_replace(split_part(auth.jwt() ->> 'email', '@', 1), '\D', '', 'g') = regexp_replace(e.phone, '\D', '', 'g')
        OR (
          (auth.jwt() ->> 'email') LIKE '%@phone.hrmsystem.local'
          AND (
            regexp_replace(split_part(auth.jwt() ->> 'email', '@', 1), '\D', '', 'g') LIKE concat('%', regexp_replace(e.phone, '\D', '', 'g'))
            OR regexp_replace(e.phone, '\D', '', 'g') LIKE concat('%', regexp_replace(split_part(auth.jwt() ->> 'email', '@', 1), '\D', '', 'g'))
          )
        )
      )
    )
  )
  AND e.deleted_at IS NULL
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_my_branch_id() TO authenticated;

-- 2. Update ura_select_own_or_admin policy
DROP POLICY IF EXISTS "ura_select_own_or_admin" ON public.user_role_assignments;

CREATE POLICY "ura_select_own_or_admin" ON public.user_role_assignments
FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR lower(email) = lower(auth.jwt() ->> 'email')
  OR public.is_super_admin()
  OR (
    public.is_branch_admin()
    AND EXISTS (
      SELECT 1
      FROM employees branch_emp
      WHERE branch_emp.branch_id = public.get_my_branch_id()
        AND branch_emp.deleted_at IS NULL
        AND (
          (
            branch_emp.email IS NOT NULL
            AND trim(branch_emp.email) <> ''
            AND lower(trim(branch_emp.email)) = lower(trim(user_role_assignments.email))
          )
          OR (
            length(regexp_replace(coalesce(branch_emp.phone, ''), '\D', '', 'g')) >= 6
            AND length(regexp_replace(coalesce(split_part(user_role_assignments.email, '@', 1), ''), '\D', '', 'g')) >= 6
            AND (
              regexp_replace(split_part(user_role_assignments.email, '@', 1), '\D', '', 'g') = regexp_replace(branch_emp.phone, '\D', '', 'g')
              OR (
                user_role_assignments.email LIKE '%@phone.hrmsystem.local'
                AND (
                  regexp_replace(split_part(user_role_assignments.email, '@', 1), '\D', '', 'g') LIKE concat('%', regexp_replace(branch_emp.phone, '\D', '', 'g'))
                  OR regexp_replace(branch_emp.phone, '\D', '', 'g') LIKE concat('%', regexp_replace(split_part(user_role_assignments.email, '@', 1), '\D', '', 'g'))
                )
              )
            )
          )
        )
    )
  )
);

-- -----------------------------------------------------------------------------
-- 103/210  20260909130000_unique_employee_phone
-- -----------------------------------------------------------------------------
-- Migration: Enforce unique phone numbers across active employees
-- Normalizes phone formats (national 0... and international 855...) so duplicate numbers
-- cannot be registered in the system under any formatting.

CREATE OR REPLACE FUNCTION public.normalize_phone(raw_phone text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN raw_phone IS NULL THEN NULL
    WHEN length(regexp_replace(raw_phone, '\D', '', 'g')) < 6 THEN NULL
    WHEN regexp_replace(raw_phone, '\D', '', 'g') LIKE '855%' AND length(regexp_replace(raw_phone, '\D', '', 'g')) >= 11
      THEN '0' || substring(regexp_replace(raw_phone, '\D', '', 'g') FROM 4)
    ELSE regexp_replace(raw_phone, '\D', '', 'g')
  END;
$$;

DROP INDEX IF EXISTS public.employees_phone_unique_idx;

CREATE UNIQUE INDEX employees_phone_unique_idx
ON public.employees (public.normalize_phone(phone))
WHERE deleted_at IS NULL AND public.normalize_phone(phone) IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 104/210  20260909140000_expand_hiring_requisition_fields
-- -----------------------------------------------------------------------------
-- Expand hiring_requests with all 17 standard requisition record fields
-- 1. Add new columns
alter table hiring_requests
  add column if not exists requisition_id text unique,
  add column if not exists company text,
  add column if not exists business_unit text,
  add column if not exists division text,
  add column if not exists position_type text default 'new' check (position_type in ('new', 'replacement')),
  add column if not exists replacement_for_id uuid references employees(id) on delete set null,
  add column if not exists replacement_for_name text,
  add column if not exists location text,
  add column if not exists target_joining_date date,
  add column if not exists job_description text,
  add column if not exists hiring_manager_id uuid references employees(id) on delete set null,
  add column if not exists hiring_manager_name text;

-- 2. Create sequence and trigger for auto-generated Requisition ID (e.g. REQ-2026-0001)
create sequence if not exists hiring_request_seq;

create or replace function generate_hiring_requisition_id()
returns trigger as $$
declare
  next_val int;
  yr text;
begin
  if new.requisition_id is null or new.requisition_id = '' then
    select nextval('hiring_request_seq') into next_val;
    yr := to_char(coalesce(new.created_at, now()), 'YYYY');
    new.requisition_id := 'REQ-' || yr || '-' || lpad(next_val::text, 4, '0');
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_generate_hiring_requisition_id on hiring_requests;
create trigger trg_generate_hiring_requisition_id
before insert on hiring_requests
for each row
execute function generate_hiring_requisition_id();

-- 3. Backfill existing records with sequential requisition_id if null
do $$
declare
  r record;
  seq_counter int := 1;
  yr text;
begin
  for r in select id, created_at from hiring_requests where requisition_id is null order by created_at asc loop
    yr := to_char(coalesce(r.created_at, now()), 'YYYY');
    update hiring_requests
    set requisition_id = 'REQ-' || yr || '-' || lpad(seq_counter::text, 4, '0')
    where id = r.id;
    seq_counter := seq_counter + 1;
  end loop;
  
  -- sync sequence to the highest number
  perform setval('hiring_request_seq', greatest(seq_counter, 1));
end $$;

create index if not exists idx_hiring_requests_requisition_id on hiring_requests(requisition_id);
create index if not exists idx_hiring_requests_position_type on hiring_requests(position_type);

-- -----------------------------------------------------------------------------
-- 105/210  20260909150000_update_hiring_company_default_to_uni
-- -----------------------------------------------------------------------------
-- Update default and existing hiring request company to UNI
alter table hiring_requests alter column company set default 'UNI';
update hiring_requests set company = 'UNI' where company is null or company = 'HRM_OPS' or company = 'HRM_OPS Group';

-- -----------------------------------------------------------------------------
-- 106/210  20260909160000_candidate_master_database
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Candidate Master Database & Application History
-- =========================================================================

-- 1. Add Candidate Master Profile Columns to candidates table
alter table candidates
  add column if not exists candidate_code text unique,
  add column if not exists location text,
  add column if not exists education text,
  add column if not exists work_experience text,
  add column if not exists skills text[] default '{}'::text[],
  add column if not exists languages text[] default '{}'::text[],
  add column if not exists expected_salary numeric(12,2),
  add column if not exists notice_period text,
  add column if not exists assigned_recruiter_id uuid references employees(id) on delete set null,
  add column if not exists tags text[] default '{}'::text[];

-- 2. Sequence and Trigger for Sequential Candidate ID (CAN-YYYY-000001)
create sequence if not exists candidate_code_seq;

create or replace function generate_candidate_code()
returns trigger as $$
declare
  next_val int;
  yr text;
begin
  if new.candidate_code is null or new.candidate_code = '' then
    select nextval('candidate_code_seq') into next_val;
    yr := to_char(coalesce(new.applied_at, now()), 'YYYY');
    new.candidate_code := 'CAN-' || yr || '-' || lpad(next_val::text, 6, '0');
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_generate_candidate_code on candidates;
create trigger trg_generate_candidate_code
before insert on candidates
for each row
execute function generate_candidate_code();

-- 3. Backfill existing candidates with sequential candidate_code
do $$
declare
  r record;
  seq_counter int := 1;
  yr text;
begin
  for r in select id, coalesce(applied_at, now()) as dt from candidates where candidate_code is null order by coalesce(applied_at, now()) asc loop
    yr := to_char(r.dt, 'YYYY');
    update candidates
    set candidate_code = 'CAN-' || yr || '-' || lpad(seq_counter::text, 6, '0')
    where id = r.id;
    seq_counter := seq_counter + 1;
  end loop;

  -- Synchronize sequence
  perform setval('candidate_code_seq', greatest(seq_counter, 1));
end $$;

-- 4. Candidate Applications Table (Reusable Candidate Profile across applications)
create table if not exists candidate_applications (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references candidates(id) on delete cascade,
  job_posting_id uuid references job_postings(id) on delete set null,
  stage text not null default 'applied' check (stage in ('applied','screening','interview','offer','hired','rejected')),
  rating int check (rating between 1 and 5),
  source text,
  applied_at timestamptz not null default now(),
  outcome text default 'in_progress' check (outcome in ('in_progress','hired','rejected','withdrawn','on_hold')),
  outcome_notes text,
  notes text,
  created_at timestamptz not null default now()
);

-- Indexing for fast search and history retrieval
create index if not exists idx_candidates_candidate_code on candidates(candidate_code);
create index if not exists idx_candidates_assigned_recruiter on candidates(assigned_recruiter_id);
create index if not exists idx_candidate_apps_candidate_id on candidate_applications(candidate_id);
create index if not exists idx_candidate_apps_job_posting_id on candidate_applications(job_posting_id);

-- 5. Backfill candidate_applications for existing candidates linked to jobs
insert into candidate_applications (candidate_id, job_posting_id, stage, rating, source, applied_at, outcome, notes)
select
  c.id,
  c.job_posting_id,
  coalesce(c.stage, 'applied'),
  c.rating,
  c.source,
  coalesce(c.applied_at, now()),
  case
    when c.stage = 'hired' then 'hired'
    when c.stage = 'rejected' then 'rejected'
    else 'in_progress'
  end,
  c.notes
from candidates c
where c.job_posting_id is not null
  and not exists (
    select 1 from candidate_applications ca
    where ca.candidate_id = c.id and ca.job_posting_id = c.job_posting_id
  );

-- -----------------------------------------------------------------------------
-- 107/210  20260909170000_employee_profile_professional_fields
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Employee Profile Professional Background & Candidate Linking
-- =========================================================================

-- 1. Add professional background and candidate fields to employees table
alter table employees
  add column if not exists candidate_id uuid references candidates(id) on delete set null,
  add column if not exists candidate_code text,
  add column if not exists location text,
  add column if not exists education text,
  add column if not exists work_experience text,
  add column if not exists skills text[] default '{}'::text[],
  add column if not exists languages text[] default '{}'::text[],
  add column if not exists expected_salary numeric(12,2),
  add column if not exists notice_period text,
  add column if not exists resume_url text,
  add column if not exists resume_name text;

-- 2. Automatically link existing employees with candidates table by matching email or phone
update employees e
set
  candidate_id = c.id,
  candidate_code = coalesce(e.candidate_code, c.candidate_code),
  location = coalesce(e.location, c.location),
  education = coalesce(e.education, c.education),
  work_experience = coalesce(e.work_experience, c.work_experience),
  skills = case when e.skills is not null and cardinality(e.skills) > 0 then e.skills else c.skills end,
  languages = case when e.languages is not null and cardinality(e.languages) > 0 then e.languages else c.languages end,
  resume_url = coalesce(e.resume_url, c.resume_url),
  resume_name = coalesce(e.resume_name, c.resume_name),
  expected_salary = coalesce(e.expected_salary, c.expected_salary),
  notice_period = coalesce(e.notice_period, c.notice_period)
from candidates c
where (
  (e.email is not null and e.email != '' and lower(e.email) = lower(c.email))
  or
  (e.phone is not null and e.phone != '' and e.phone = c.phone)
);

-- -----------------------------------------------------------------------------
-- 108/210  20260910110000_candidate_funnel_stages
-- -----------------------------------------------------------------------------
-- 13-Stage Candidate Lifecycle Funnel
-- Allows management and recruiters to track candidates across the full hiring lifecycle:
-- CV Received -> Screening -> Shortlisted -> HR Interview -> Hiring Manager Interview
-- -> Final Interview -> Selected -> Salary Negotiation -> Offer -> Accepted
-- -> Documents -> Contract -> Hired (+ Rejected)

-- Drop existing check constraints on candidates table
alter table if exists candidates
  drop constraint if exists candidates_stage_check;

alter table if exists candidates
  add constraint candidates_stage_check check (
    stage in (
      'applied',
      'cv_received',
      'screening',
      'shortlisted',
      'interview',
      'hr_interview',
      'hiring_manager_interview',
      'final_interview',
      'selected',
      'salary_negotiation',
      'offer',
      'accepted',
      'documents',
      'contract',
      'hired',
      'rejected'
    )
  );

-- Drop and update check constraints on candidate_applications table
alter table if exists candidate_applications
  drop constraint if exists candidate_applications_stage_check;

alter table if exists candidate_applications
  add constraint candidate_applications_stage_check check (
    stage in (
      'applied',
      'cv_received',
      'screening',
      'shortlisted',
      'interview',
      'hr_interview',
      'hiring_manager_interview',
      'final_interview',
      'selected',
      'salary_negotiation',
      'offer',
      'accepted',
      'documents',
      'contract',
      'hired',
      'rejected'
    )
  );

-- Update column defaults to 'cv_received'
alter table if exists candidates
  alter column stage set default 'cv_received';

alter table if exists candidate_applications
  alter column stage set default 'cv_received';

-- -----------------------------------------------------------------------------
-- 109/210  20260910120000_standing_notification_recruitment_subscription
-- -----------------------------------------------------------------------------
-- Standing Notification Subscription: Add assigned_recruiter fields & stage tracking
alter table if exists hiring_requests
  add column if not exists assigned_recruiter_id uuid references employees(id) on delete set null,
  add column if not exists assigned_recruiter_name text,
  add column if not exists stage_entered_at timestamptz default now();

-- Backfill assigned_recruiter from hr_assigned_to if present
update hiring_requests
set assigned_recruiter_id = coalesce(assigned_recruiter_id, hr_assigned_to_id),
    assigned_recruiter_name = coalesce(assigned_recruiter_name, hr_assigned_to_name)
where assigned_recruiter_id is null and hr_assigned_to_id is not null;

-- Synchronize hr_assigned_to from assigned_recruiter if hr_assigned_to is null
update hiring_requests
set hr_assigned_to_id = coalesce(hr_assigned_to_id, assigned_recruiter_id),
    hr_assigned_to_name = coalesce(hr_assigned_to_name, assigned_recruiter_name)
where hr_assigned_to_id is null and assigned_recruiter_id is not null;

-- Index for quick recruiter queries & stage SLA tracking
create index if not exists idx_hiring_requests_assigned_recruiter on hiring_requests(assigned_recruiter_id);
create index if not exists idx_hiring_requests_stage_entered_at on hiring_requests(stage_entered_at);

-- -----------------------------------------------------------------------------
-- 110/210  20260910130000_fix_requisition_id_sequence
-- -----------------------------------------------------------------------------
-- Resync hiring_request_seq to max requisition_id and improve trigger robustness
do $$
declare
  max_num int := 0;
  r record;
  num_val int;
begin
  for r in select requisition_id from hiring_requests where requisition_id ~ '^REQ-[0-9]{4}-[0-9]+$' loop
    num_val := split_part(r.requisition_id, '-', 3)::int;
    if num_val > max_num then
      max_num := num_val;
    end if;
  end loop;

  if max_num > 0 then
    perform setval('hiring_request_seq', max_num);
  end if;
end $$;

-- Update trigger function to never collide even if sequence slips
create or replace function generate_hiring_requisition_id()
returns trigger as $$
declare
  next_val int;
  yr text;
  candidate_id text;
  exists_count int;
begin
  if new.requisition_id is null or new.requisition_id = '' then
    yr := to_char(coalesce(new.created_at, now()), 'YYYY');
    loop
      select nextval('hiring_request_seq') into next_val;
      candidate_id := 'REQ-' || yr || '-' || lpad(next_val::text, 4, '0');
      select count(*) into exists_count from hiring_requests where requisition_id = candidate_id;
      if exists_count = 0 then
        new.requisition_id := candidate_id;
        exit;
      end if;
    end loop;
  end if;
  return new;
end;
$$ language plpgsql;

-- -----------------------------------------------------------------------------
-- 111/210  20260910140000_align_recruitment_pipeline_roles
-- -----------------------------------------------------------------------------
-- Align app_roles permissions for recruitment pipeline:
-- Stage 1: Branch / BU CEO Admin (hiring_requests_branch_approve = true)
-- Stage 2: HR Manager (hiring_requests_hr_review = true)
-- Stage 3: HR Admin Director (hiring_requests_hr_admin_approve = true)
-- Stage 4: Chairwoman (hiring_requests_chairman_approve = true)

update app_roles set
  hiring_requests_branch_approve = false,
  hiring_requests_hr_review = true,
  hiring_requests_hr_admin_approve = false,
  hiring_requests_chairman_approve = false
where name = 'HR Manager';

update app_roles set
  hiring_requests_branch_approve = false,
  hiring_requests_hr_review = false,
  hiring_requests_hr_admin_approve = true,
  hiring_requests_chairman_approve = false
where name = 'HR Admin Director';

update app_roles set
  hiring_requests_branch_approve = true,
  hiring_requests_hr_review = false,
  hiring_requests_hr_admin_approve = false,
  hiring_requests_chairman_approve = false
where name in ('BU CEO Admin', 'Branch Admin', 'Branch Manager');

update app_roles set
  hiring_requests_branch_approve = true,
  hiring_requests_hr_review = false,
  hiring_requests_hr_admin_approve = false,
  hiring_requests_chairman_approve = true
where name in ('Chairwoman', 'Chairman');

update app_roles set
  hiring_requests_branch_approve = false
where name in ('IT Manager', 'Employee');

-- -----------------------------------------------------------------------------
-- 112/210  20260910150000_job_description_module
-- -----------------------------------------------------------------------------
-- Native Job Description Module Migration
-- 1. Create job_description_templates table for reusable enterprise JD library
create table if not exists job_description_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  department text not null,
  business_unit text,
  branch_id uuid references branches(id) on delete set null,
  job_summary text not null,
  responsibilities text not null,
  requirements text not null,
  qualifications text not null,
  reporting_line text,
  version int not null default 1,
  created_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable RLS and public policies for authenticated users
alter table job_description_templates enable row level security;

drop policy if exists "Allow all authenticated users to read JD templates" on job_description_templates;
create policy "Allow all authenticated users to read JD templates"
  on job_description_templates for select
  to authenticated
  using (true);
  

drop policy if exists "Allow all authenticated users to insert JD templates" on job_description_templates;
create policy "Allow all authenticated users to insert JD templates"
  on job_description_templates for insert
  to authenticated
  with check (true);

drop policy if exists "Allow all authenticated users to update JD templates" on job_description_templates;
create policy "Allow all authenticated users to update JD templates"
  on job_description_templates for update
  to authenticated
  using (true);

-- 2. Add native structured JD fields to hiring_requests
alter table hiring_requests
  add column if not exists jd_summary text,
  add column if not exists jd_responsibilities text,
  add column if not exists jd_requirements text,
  add column if not exists jd_qualifications text,
  add column if not exists jd_reporting_line text,
  add column if not exists jd_template_id uuid references job_description_templates(id) on delete set null,
  add column if not exists jd_version int default 1;

-- 3. Unique index to support reusable templates per title and department
create unique index if not exists idx_job_description_templates_title_dept
  on job_description_templates (title, department);

-- -----------------------------------------------------------------------------
-- 113/210  20260912000000_offer_letters
-- -----------------------------------------------------------------------------
-- Offer Letter Module Migration
-- Handles the complete offer lifecycle:
-- Selected -> Salary Proposal -> Salary Approval -> Generate Offer Letter -> HR Review -> Approval -> Issue Offer -> Candidate Accept / Reject

create table if not exists public.offer_letters (
  id uuid primary key default gen_random_uuid(),
  offer_number text not null unique,
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  candidate_name text not null,
  candidate_email text,
  candidate_phone text,
  candidate_address text,
  hiring_request_id uuid references public.hiring_requests(id) on delete set null,
  job_posting_id uuid references public.job_postings(id) on delete set null,
  job_title text not null,
  department text not null,
  division text,
  business_unit text,
  branch_id uuid references public.branches(id) on delete set null,
  reporting_to text,
  employment_type text not null default 'Full-time',
  working_days text default 'Monday to Saturday Half',
  working_time text default '8:00 am – 5:00 pm',
  base_salary numeric not null default 0,
  probation_salary numeric,
  probation_months integer not null default 3,
  target_start_date date not null,
  allowances jsonb default '[]'::jsonb,
  benefits_summary text,
  special_terms text,
  status text not null default 'salary_proposal' check (
    status in (
      'salary_proposal',
      'salary_approved',
      'draft_letter',
      'hr_review',
      'management_approval',
      'approved',
      'issued',
      'accepted',
      'rejected'
    )
  ),

  -- Audit & Approval timestamps & actors
  proposed_by_id uuid,
  proposed_by_name text,
  proposed_at timestamptz default now(),
  proposal_notes text,

  salary_approved_by text,
  salary_approved_at timestamptz,
  salary_approval_notes text,

  hr_reviewed_by text,
  hr_reviewed_at timestamptz,
  hr_review_notes text,

  management_approved_by text,
  management_approved_at timestamptz,
  management_approval_notes text,

  issued_by text,
  issued_at timestamptz,
  expiry_date date,

  decision_at timestamptz,
  decision_notes text,
  rejection_reason text,

  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  deleted_at timestamptz,
  deleted_by text
);

-- Indices for performance
create index if not exists idx_offer_letters_candidate_id on public.offer_letters(candidate_id);
create index if not exists idx_offer_letters_status on public.offer_letters(status);
create index if not exists idx_offer_letters_hiring_request on public.offer_letters(hiring_request_id);
create index if not exists idx_offer_letters_deleted_at on public.offer_letters(deleted_at);

-- Enable RLS
alter table public.offer_letters enable row level security;

drop policy if exists "Allow all authenticated users to view offer letters" on public.offer_letters;
create policy "Allow all authenticated users to view offer letters"
  on public.offer_letters for select
  to authenticated
  using (true);

drop policy if exists "Allow authenticated users to insert offer letters" on public.offer_letters;
create policy "Allow authenticated users to insert offer letters"
  on public.offer_letters for insert
  to authenticated
  with check (true);

drop policy if exists "Allow authenticated users to update offer letters" on public.offer_letters;
create policy "Allow authenticated users to update offer letters"
  on public.offer_letters for update
  to authenticated
  using (true);

drop policy if exists "Allow authenticated users to delete offer letters" on public.offer_letters;
create policy "Allow authenticated users to delete offer letters"
  on public.offer_letters for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 114/210  20260912000001_candidate_approvals
-- -----------------------------------------------------------------------------
-- Migration: Candidate Approval Form (CAF) Workflow
-- Follows the Selected -> Candidate Approval -> Salary Negotiation recruitment progression

create table if not exists public.candidate_approvals (
  id text primary key,
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  form_number text not null,
  branch_id uuid references public.branches(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'in_review', 'approved', 'rejected')),

  -- Section I: Candidate & Role Overview
  candidate_name text not null,
  gender text default 'Female',
  position_applied text not null,
  business_unit text,
  department text,
  hiring_manager text,
  current_salary text,
  expectation_salary text,
  current_benefit text,
  notice_period text,

  -- Section II: Candidate Evaluation Summary
  education_and_skill text,
  work_experience text,
  strengths text,
  improvement text,
  overall_assessment text,
  interview_panels jsonb default '[]'::jsonb,

  -- Section III: 4 Signatories
  signatories jsonb default '{}'::jsonb,

  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  completed_at timestamptz,
  deleted_at timestamptz,
  deleted_by text
);

-- Indices
create index if not exists idx_candidate_approvals_candidate on public.candidate_approvals(candidate_id);
create index if not exists idx_candidate_approvals_status on public.candidate_approvals(status);
create index if not exists idx_candidate_approvals_deleted_at on public.candidate_approvals(deleted_at);

-- RLS
alter table public.candidate_approvals enable row level security;

drop policy if exists "Allow all authenticated users to view candidate approvals" on public.candidate_approvals;
create policy "Allow all authenticated users to view candidate approvals"
  on public.candidate_approvals for select
  to authenticated
  using (true);

drop policy if exists "Allow authenticated users to insert candidate approvals" on public.candidate_approvals;
create policy "Allow authenticated users to insert candidate approvals"
  on public.candidate_approvals for insert
  to authenticated
  with check (true);

drop policy if exists "Allow authenticated users to update candidate approvals" on public.candidate_approvals;
create policy "Allow authenticated users to update candidate approvals"
  on public.candidate_approvals for update
  to authenticated
  using (true);

drop policy if exists "Allow authenticated users to delete candidate approvals" on public.candidate_approvals;
create policy "Allow authenticated users to delete candidate approvals"
  on public.candidate_approvals for delete
  to authenticated
  using (true);

-- -----------------------------------------------------------------------------
-- 115/210  20260912000002_candidate_approval_role_permissions
-- -----------------------------------------------------------------------------
-- Migration: Candidate Approval Role Permissions
-- Adds granular signing permissions to app_roles for Candidate Approval Form (CAF) steps

alter table public.app_roles
  add column if not exists candidate_approval_ceo_sign boolean not null default false,
  add column if not exists candidate_approval_hr_sign boolean not null default false,
  add column if not exists candidate_approval_director_sign boolean not null default false,
  add column if not exists candidate_approval_chairwoman_sign boolean not null default false;

-- -----------------------------------------------------------------------------
-- 116/210  20260912000003_add_candidate_approval_stage
-- -----------------------------------------------------------------------------
-- Add 'candidate_approval' to candidates and candidate_applications stage check constraints

alter table if exists candidates
  drop constraint if exists candidates_stage_check;

alter table if exists candidates
  add constraint candidates_stage_check check (
    stage in (
      'applied',
      'cv_received',
      'screening',
      'shortlisted',
      'interview',
      'hr_interview',
      'hiring_manager_interview',
      'final_interview',
      'selected',
      'candidate_approval',
      'salary_negotiation',
      'offer',
      'accepted',
      'documents',
      'contract',
      'hired',
      'rejected'
    )
  );

alter table if exists candidate_applications
  drop constraint if exists candidate_applications_stage_check;

alter table if exists candidate_applications
  add constraint candidate_applications_stage_check check (
    stage in (
      'applied',
      'cv_received',
      'screening',
      'shortlisted',
      'interview',
      'hr_interview',
      'hiring_manager_interview',
      'final_interview',
      'selected',
      'candidate_approval',
      'salary_negotiation',
      'offer',
      'accepted',
      'documents',
      'contract',
      'hired',
      'rejected'
    )
  );

-- -----------------------------------------------------------------------------
-- 117/210  20260912000004_update_offer_letters_schema
-- -----------------------------------------------------------------------------
-- Migration: Add signatories column and update status check constraint on offer_letters
-- Allows the 4-tier recruitment authorization statuses ('pending_bu_ceo', 'pending_hr_manager', 'pending_hr_director', 'pending_chairwoman')
-- and stores executive signatory audit metadata across BU CEO, HR Manager, HR Admin Director, and Chairwoman.

alter table public.offer_letters add column if not exists signatories jsonb default '{}'::jsonb;

alter table public.offer_letters drop constraint if exists offer_letters_status_check;

alter table public.offer_letters add constraint offer_letters_status_check check (
  status in (
    'salary_proposal',
    'pending_bu_ceo',
    'pending_hr_manager',
    'pending_hr_director',
    'pending_chairwoman',
    'approved',
    'issued',
    'accepted',
    'rejected',
    'salary_approved',
    'draft_letter',
    'hr_review',
    'management_approval'
  )
);

-- -----------------------------------------------------------------------------
-- 118/210  20260915100000_employee_movements
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Employee Movements / Personnel Action Tracking
-- Tracks: Probation, Pass Probation, Transfer, Promote, Demote,
--         Salary Adjustment, Change Contract
-- =========================================================================

create table if not exists employee_movements (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  movement_type text not null check (
    movement_type in (
      'probation',
      'pass_probation',
      'transfer',
      'promote',
      'demote',
      'salary_adjustment',
      'change_contract'
    )
  ),
  title text not null,
  effective_date date not null default current_date,
  previous_values jsonb not null default '{}'::jsonb,
  new_values jsonb not null default '{}'::jsonb,
  remarks text,
  document_url text,
  document_name text,
  branch_id uuid references branches(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_employee_movements_employee_id on employee_movements(employee_id);
create index if not exists idx_employee_movements_branch_id on employee_movements(branch_id);
create index if not exists idx_employee_movements_effective_date on employee_movements(effective_date);
create index if not exists idx_employee_movements_movement_type on employee_movements(movement_type);

-- Enable RLS
alter table employee_movements enable row level security;

-- Policies
create policy "Allow read access to employee movements for authenticated users"
  on employee_movements for select
  to authenticated
  using (deleted_at is null);

create policy "Allow insert access to employee movements for authenticated users"
  on employee_movements for insert
  to authenticated
  with check (true);

create policy "Allow update access to employee movements for authenticated users"
  on employee_movements for update
  to authenticated
  using (true)
  with check (true);

create policy "Allow delete access to employee movements for authenticated users"
  on employee_movements for delete
  to authenticated
  using (true);

grant all on table employee_movements to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 119/210  20260915110000_add_warning_fields_to_disciplinary
-- -----------------------------------------------------------------------------
-- Migration: Add Warning Management fields to disciplinary_records
-- Supports: Warning Type, Warning Date, Description, Action to Take, Employee Promise, Remark, and File Attachment

alter table disciplinary_records
  add column if not exists warning_type text,
  add column if not exists warning_date date,
  add column if not exists action_to_take text,
  add column if not exists employee_promise text,
  add column if not exists remark text,
  add column if not exists document_url text,
  add column if not exists document_name text;

-- Remove rigid constraint on type if exists so custom progressive warning types can be used
alter table disciplinary_records drop constraint if exists disciplinary_records_type_check;

-- Indexes for performance
create index if not exists idx_disciplinary_records_warning_date on disciplinary_records(warning_date);
create index if not exists idx_disciplinary_records_warning_type on disciplinary_records(warning_type);
create index if not exists idx_disciplinary_records_employee_date on disciplinary_records(employee_id, incident_date desc);

-- -----------------------------------------------------------------------------
-- 120/210  20260915120000_nssf_management_enhancements
-- -----------------------------------------------------------------------------
-- Migration: NSSF Management Enhancements for employees
-- Adds nationality, nssf_card_url, and indexes for fast NSSF lookup

alter table employees
  add column if not exists kh_name text,
  add column if not exists nssf_number text,
  add column if not exists gender text check (gender in ('Male', 'Female', 'Other')),
  add column if not exists date_of_birth date,
  add column if not exists basic_salary numeric(12,2),
  add column if not exists nationality text default 'Cambodian',
  add column if not exists nssf_card_url text;

-- Indexes for fast search
create index if not exists idx_employees_nssf_number on employees(nssf_number);
create index if not exists idx_employees_kh_name on employees(kh_name);

-- Backfill basic_salary from latest payroll_records where employees.basic_salary is null
update employees e
set basic_salary = p.base_salary
from (
  select distinct on (employee_id) employee_id, base_salary
  from payroll_records
  where base_salary is not null and base_salary > 0
  order by employee_id, created_at desc
) p
where e.id = p.employee_id
  and (e.basic_salary is null or e.basic_salary = 0);

-- candidates already carries these fields in production (added ad hoc, outside of
-- migrations); declare them here too so this backfill works on any environment.
alter table candidates
  add column if not exists kh_name text,
  add column if not exists nssf_number text,
  add column if not exists gender text,
  add column if not exists date_of_birth date,
  add column if not exists basic_salary numeric(12,2);

-- Backfill kh_name, nssf_number, date_of_birth, gender from candidates table where linked
update employees e
set
  kh_name = coalesce(e.kh_name, c.kh_name),
  nssf_number = coalesce(e.nssf_number, c.nssf_number),
  gender = coalesce(e.gender, c.gender),
  date_of_birth = coalesce(e.date_of_birth, c.date_of_birth::date),
  basic_salary = coalesce(e.basic_salary, c.basic_salary)
from candidates c
where e.candidate_id = c.id
   or (e.email is not null and e.email != '' and lower(e.email) = lower(c.email))
   or (e.phone is not null and e.phone != '' and e.phone = c.phone);

-- -----------------------------------------------------------------------------
-- 121/210  20260916100000_employee_exits
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Employee Exit Management
-- Records formal exits when employees leave the company
-- =========================================================================

create table if not exists employee_exits (
  id                  uuid primary key default gen_random_uuid(),
  employee_id         uuid references employees(id) on delete set null,
  exit_type           text not null check (exit_type in (
                        'resignation','termination','retirement',
                        'contract_end','abandonment','mutual_agreement','death'
                      )),
  last_working_day    date not null,
  reason_type         text not null check (reason_type in (
                        'personal','better_opportunity','health','performance',
                        'misconduct','restructuring','relocation','retirement',
                        'contract_end','other'
                      )),
  reason_description  text,
  document_url        text,
  document_name       text,
  status              text not null default 'active' check (status in ('active','cancelled')),
  recorded_by         text,
  created_at          timestamptz not null default now()
);

create index if not exists idx_employee_exits_employee_id    on employee_exits(employee_id);
create index if not exists idx_employee_exits_last_working_day on employee_exits(last_working_day desc);
create index if not exists idx_employee_exits_exit_type      on employee_exits(exit_type);

-- RLS
alter table employee_exits enable row level security;

create policy "Authenticated users can read exits"
  on employee_exits for select
  using (auth.role() = 'authenticated');

create policy "Authenticated users can insert exits"
  on employee_exits for insert
  with check (auth.role() = 'authenticated');

create policy "Authenticated users can update exits"
  on employee_exits for update
  using (auth.role() = 'authenticated');

create policy "Authenticated users can delete exits"
  on employee_exits for delete
  using (auth.role() = 'authenticated');

-- -----------------------------------------------------------------------------
-- 122/210  20260916110000_complaints_suggestions
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Complaints & Suggestions Management
-- Tracks workplace complaints, suggestions, and grievances by BU
-- =========================================================================

create table if not exists complaints_suggestions (
  id                  uuid primary key default gen_random_uuid(),
  branch_id           uuid references branches(id) on delete cascade,
  employee_id         uuid references employees(id) on delete set null,
  type                text not null check (type in ('complaint', 'suggestion', 'grievance')),
  entry_date          date not null default current_date,
  target_to           text not null,
  subject             text not null,
  details             text not null,
  suggestion          text,
  remark              text,
  status              text not null default 'pending' check (status in ('pending', 'in_review', 'resolved', 'dismissed')),
  attachment_url      text,
  attachment_name     text,
  recorded_by         text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists idx_complaints_suggestions_branch_id   on complaints_suggestions(branch_id);
create index if not exists idx_complaints_suggestions_employee_id on complaints_suggestions(employee_id);
create index if not exists idx_complaints_suggestions_type        on complaints_suggestions(type);
create index if not exists idx_complaints_suggestions_status      on complaints_suggestions(status);
create index if not exists idx_complaints_suggestions_entry_date  on complaints_suggestions(entry_date desc);

-- Enable RLS
alter table complaints_suggestions enable row level security;

create policy "Authenticated users can read complaints_suggestions"
  on complaints_suggestions for select
  using (auth.role() = 'authenticated');

create policy "Authenticated users can insert complaints_suggestions"
  on complaints_suggestions for insert
  with check (auth.role() = 'authenticated');

create policy "Authenticated users can update complaints_suggestions"
  on complaints_suggestions for update
  using (auth.role() = 'authenticated');

create policy "Authenticated users can delete complaints_suggestions"
  on complaints_suggestions for delete
  using (auth.role() = 'authenticated');

-- -----------------------------------------------------------------------------
-- 123/210  20260916120000_employee_33_hiring_fields
-- -----------------------------------------------------------------------------
-- =========================================================================
-- 33 Standard Fields Hiring & Employment Information for Employees
-- =========================================================================

-- 1. Ensure all 33 hiring and employment columns exist on the employees table
alter table employees
  add column if not exists title text default 'Mr',
  add column if not exists display_name text,
  add column if not exists foreign_name text,
  add column if not exists nationality text default 'Khmer',
  add column if not exists is_resident boolean default true,
  add column if not exists fringe_benefit boolean default false,
  add column if not exists blood_group text default 'None',
  add column if not exists religion text default 'None',
  add column if not exists employee_tax_number text,
  add column if not exists employee_code text,
  add column if not exists full_name text,
  add column if not exists kh_name text,
  add column if not exists gender text,
  add column if not exists date_of_birth date,
  add column if not exists marital_status text,
  add column if not exists national_id_number text,
  add column if not exists bank_accounts jsonb default '[]'::jsonb,
  add column if not exists identifications jsonb default '[]'::jsonb,
  add column if not exists permanent_address text,
  add column if not exists permanent_city text,
  add column if not exists permanent_province text,
  add column if not exists permanent_postal_code text,
  add column if not exists permanent_country text default 'Cambodia',
  add column if not exists same_as_present_address boolean default true,
  add column if not exists home_phone text,
  add column if not exists office_phone text,
  add column if not exists emergency_contacts jsonb default '[]'::jsonb,
  add column if not exists family_members jsonb default '[]'::jsonb,
  add column if not exists education_history jsonb default '[]'::jsonb,
  add column if not exists training_history jsonb default '[]'::jsonb,
  add column if not exists employment_history jsonb default '[]'::jsonb,
  add column if not exists achievement_history jsonb default '[]'::jsonb,
  add column if not exists personal_attachments jsonb default '[]'::jsonb,
  add column if not exists code_bu text,
  add column if not exists bu_full_name text,
  add column if not exists handle_bu text,
  add column if not exists division text,
  add column if not exists position text,
  add column if not exists site text,
  add column if not exists working_location text,
  add column if not exists working_hour text,
  add column if not exists total_working_days text,
  add column if not exists employment_type text default 'Full Time',
  add column if not exists start_date date,
  add column if not exists line_manager text,
  add column if not exists contract_type text default 'FDC',
  add column if not exists fdc_end_date date,
  add column if not exists contract_effective_date date,
  add column if not exists contract_end_date date,
  add column if not exists contract_rate numeric(12,2),
  add column if not exists contract_rate_currency text default 'USD',
  add column if not exists contract_rate_frequency text default 'Monthly',
  add column if not exists contract_rate_after numeric(12,2),
  add column if not exists contract_rate_after_currency text default 'USD',
  add column if not exists contract_rate_after_frequency text default 'Monthly',
  add column if not exists contract_remark text,
  add column if not exists hiring_status text default 'probation',
  add column if not exists basic_salary numeric(12,2),
  add column if not exists tax_method text default 'Resident',
  add column if not exists allowance text,
  add column if not exists bank_account_number text,
  add column if not exists bank_name text,
  add column if not exists nssf_number text,
  add column if not exists current_address text,
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_phone_number text,
  add column if not exists documents jsonb default '[]'::jsonb;

-- 2. Create indexes for performance and rapid search
create index if not exists idx_employees_employee_code on employees(employee_code);
create index if not exists idx_employees_code_bu on employees(code_bu);
create index if not exists idx_employees_national_id on employees(national_id_number);
create index if not exists idx_employees_nssf_number on employees(nssf_number);

-- 3. Backfill full_name and start_date where missing
update employees
set
  full_name = coalesce(full_name, trim(concat(first_name, ' ', last_name))),
  start_date = coalesce(start_date, join_date)
where full_name is null or start_date is null;

-- -----------------------------------------------------------------------------
-- 124/210  20260916130000_employee_payroll_structure_and_rate_items
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Employee Payroll Structure, Tax Salary, Rate Items & Payroll Attachments
-- =========================================================================

alter table employees
  add column if not exists payroll_structure text default 'Standard Monthly',
  add column if not exists apply_day_in_month boolean default false,
  add column if not exists apply_working_hours_per_day boolean default false,
  add column if not exists tax_salary numeric(12,2),
  add column if not exists tax_salary_currency text default 'USD',
  add column if not exists tax_salary_frequency text default 'Monthly',
  add column if not exists rate_items jsonb default '[]'::jsonb,
  add column if not exists payroll_attachments jsonb default '[]'::jsonb;

-- -----------------------------------------------------------------------------
-- 125/210  20260916140000_add_register_nssf_to_employees
-- -----------------------------------------------------------------------------
-- Migration: Add register_nssf to employees table
ALTER TABLE employees
ADD COLUMN IF NOT EXISTS register_nssf BOOLEAN DEFAULT FALSE;

-- -----------------------------------------------------------------------------
-- 126/210  20260916150000_employee_asset_bookings
-- -----------------------------------------------------------------------------
-- Migration: Add asset_bookings and asset_attachments to employees table
ALTER TABLE employees
ADD COLUMN IF NOT EXISTS asset_bookings JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS asset_attachments JSONB DEFAULT '[]'::jsonb;

-- Create GIN indexes for rapid JSON queries if needed
CREATE INDEX IF NOT EXISTS idx_employees_asset_bookings ON employees USING GIN (asset_bookings);

-- -----------------------------------------------------------------------------
-- 127/210  20260916160000_asset_inventory_fields
-- -----------------------------------------------------------------------------
-- Migration: Add standard asset inventory fields to it_assets table
ALTER TABLE it_assets
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS purchase_date DATE,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS condition TEXT DEFAULT 'New',
  ADD COLUMN IF NOT EXISTS price NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS price_currency TEXT DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS site TEXT,
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb;

-- Backfill category from type if category is null
UPDATE it_assets
SET category = type
WHERE category IS NULL AND type IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 128/210  20260916170000_nssf_detailed_fields
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Detailed NSSF (National Social Security Fund) Registration Fields
-- =========================================================================

alter table employees
  add column if not exists register_nssf boolean default false,
  add column if not exists nssf_number text,
  add column if not exists nssf_joining_date date,
  add column if not exists nssf_first_name_kh text,
  add column if not exists nssf_last_name_kh text,
  add column if not exists nssf_first_name_latin text,
  add column if not exists nssf_last_name_latin text,
  add column if not exists nssf_monthly_wage_type text default 'Formula',
  add column if not exists nssf_monthly_wage text default 'Taxable Salary',
  add column if not exists nssf_seniority_pension_fund text,
  add column if not exists nssf_remark text,
  add column if not exists nssf_status text default 'Active';

create index if not exists idx_employees_nssf_number on employees(nssf_number);

-- -----------------------------------------------------------------------------
-- 129/210  20260916180000_exit_form_fields
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Employee Exit Form Enhancement Fields
-- Adds blacklist, remark, contracts, and severance pay information
-- =========================================================================

alter table employee_exits
  add column if not exists is_blacklisted boolean default false,
  add column if not exists remark text,
  add column if not exists contract_type text,
  add column if not exists severance_pay_info jsonb default '{}'::jsonb,
  add column if not exists severance_amount numeric default 0;

-- Optional index on blacklisted exits for quick audit
create index if not exists idx_employee_exits_blacklisted on employee_exits(is_blacklisted) where is_blacklisted = true;

-- -----------------------------------------------------------------------------
-- 130/210  20260916190000_exit_settings
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Exit Settings Migration
-- Configurable Exit Types & Reason Types with Role-based Access Control
-- =========================================================================

-- 1. Create exit_types table
create table if not exists exit_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  code text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  display_order int default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Clean duplicates if any exist before adding unique constraint
delete from exit_types
where ctid not in (
  select min(ctid) from exit_types group by name
);

-- Add unique constraint if table already existed without it
do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'exit_types_name_unique'
  ) then
    alter table exit_types add constraint exit_types_name_unique unique (name);
  end if;
end $$;

-- 2. Create exit_reason_types table
create table if not exists exit_reason_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  display_order int default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Clean duplicates if any exist before adding unique constraint
delete from exit_reason_types
where ctid not in (
  select min(ctid) from exit_reason_types group by name
);

-- Add unique constraint if table already existed without it
do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'exit_reason_types_name_unique'
  ) then
    alter table exit_reason_types add constraint exit_reason_types_name_unique unique (name);
  end if;
end $$;

-- 3. Relax check constraints on employee_exits if present
alter table employee_exits drop constraint if exists employee_exits_exit_type_check;
alter table employee_exits drop constraint if exists employee_exits_reason_type_check;

-- 4. Add permission column to app_roles for role permission customization
alter table app_roles add column if not exists exit_manage_settings boolean not null default false;

-- 5. Seed default Exit Types matching business specifications
insert into exit_types (name, display_order, status)
values
  ('Cut Off', 1, 'active'),
  ('End Contract', 2, 'active'),
  ('Fail Probation', 3, 'active'),
  ('Reject to Join', 4, 'active'),
  ('Resignation', 5, 'active'),
  ('Suspension', 6, 'active'),
  ('Termination', 7, 'active'),
  ('Walk out', 8, 'active')
on conflict do nothing;

-- 6. Seed default Exit Reason Types
insert into exit_reason_types (name, display_order, status)
values
  ('Better Opportunity', 1, 'active'),
  ('Career Growth', 2, 'active'),
  ('Compensation / Salary', 3, 'active'),
  ('Contract Expiration', 4, 'active'),
  ('Family / Personal Matters', 5, 'active'),
  ('Health / Medical', 6, 'active'),
  ('Misconduct', 7, 'active'),
  ('Performance Issue', 8, 'active'),
  ('Personal Reasons', 9, 'active'),
  ('Relocation', 10, 'active'),
  ('Restructuring / Layoff', 11, 'active'),
  ('Retirement', 12, 'active'),
  ('Other', 13, 'active')
on conflict do nothing;

-- 7. Enable RLS
alter table exit_types enable row level security;
alter table exit_reason_types enable row level security;

drop policy if exists "Authenticated users can read exit_types" on exit_types;
create policy "Authenticated users can read exit_types"
  on exit_types for select using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can insert exit_types" on exit_types;
create policy "Authenticated users can insert exit_types"
  on exit_types for insert with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can update exit_types" on exit_types;
create policy "Authenticated users can update exit_types"
  on exit_types for update using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can delete exit_types" on exit_types;
create policy "Authenticated users can delete exit_types"
  on exit_types for delete using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can read exit_reason_types" on exit_reason_types;
create policy "Authenticated users can read exit_reason_types"
  on exit_reason_types for select using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can insert exit_reason_types" on exit_reason_types;
create policy "Authenticated users can insert exit_reason_types"
  on exit_reason_types for insert with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can update exit_reason_types" on exit_reason_types;
create policy "Authenticated users can update exit_reason_types"
  on exit_reason_types for update using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can delete exit_reason_types" on exit_reason_types;
create policy "Authenticated users can delete exit_reason_types"
  on exit_reason_types for delete using (auth.role() = 'authenticated');

-- -----------------------------------------------------------------------------
-- 131/210  20260916200000_employee_settings
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Employee Settings Migration
-- General Settings, Alerts, Auto Number, Employee Fields & Rate Items
-- =========================================================================

-- 1. Create employee_settings table (singleton record)
create table if not exists employee_settings (
  id text primary key default 'default',
  is_show_salary_type text not null default 'show' check (is_show_salary_type in ('show', 'hide')),
  employee_restrict_age int not null default 17,

  -- Identification expiration alerts (days before expiration)
  alert_passport_days int not null default 60,
  alert_driver_license_days int not null default 60,
  alert_visa_days int not null default 60,
  alert_work_permit_days int not null default 60,
  alert_national_id_days int not null default 60,

  -- Anniversary alerts
  alert_joining_days int not null default 45,
  alert_joining_recurring boolean not null default true,
  alert_birthday_days int not null default 30,
  alert_birthday_send_message boolean not null default false,

  -- Auto employee code configuration
  auto_employee_code_enabled boolean not null default true,
  auto_employee_code_prefix text default '',
  auto_employee_code_middle text default '',
  auto_employee_code_sequence int not null default 1889,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Insert default row if not exists
insert into employee_settings (
  id, is_show_salary_type, employee_restrict_age,
  alert_passport_days, alert_driver_license_days, alert_visa_days, alert_work_permit_days, alert_national_id_days,
  alert_joining_days, alert_joining_recurring, alert_birthday_days, alert_birthday_send_message,
  auto_employee_code_enabled, auto_employee_code_prefix, auto_employee_code_middle, auto_employee_code_sequence
)
values (
  'default', 'show', 17,
  60, 60, 60, 60, 60,
  45, true, 30, false,
  true, '', '', 1889
)
on conflict (id) do nothing;

-- 2. Create employee_rate_items table
create table if not exists employee_rate_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  default_amount numeric(12,2) default 0,
  remark text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  display_order int default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Deduplicate before adding unique constraint if table already exists
delete from employee_rate_items
where ctid not in (
  select min(ctid) from employee_rate_items group by name
);

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'employee_rate_items_name_unique'
  ) then
    alter table employee_rate_items add constraint employee_rate_items_name_unique unique (name);
  end if;
end $$;

-- Seed default rate items
insert into employee_rate_items (name, default_amount, remark, display_order, status)
values
  ('Gasoline', 0, '', 1, 'active'),
  ('Attendance', 0, '', 2, 'active'),
  ('Accommodation', 0, '', 3, 'active'),
  ('Transportation', 0, 'Covering on transportation fees and maintenance.', 4, 'active'),
  ('Parking', 0, 'For staff at store PP0003 only - 6.5 USD!', 5, 'active'),
  ('Phone', 0, '', 6, 'active'),
  ('13th month salary', 0, 'Offer to specific employees with latest basic salary every anniversary.', 7, 'active'),
  ('N.OT Allowance', 0, 'An allowance is provided to an employee for 1 time normal OT.', 8, 'active'),
  ('Position', 0, '', 9, 'active')
on conflict (name) do nothing;

-- 3. Create employee_field_settings table
create table if not exists employee_field_settings (
  id uuid primary key default gen_random_uuid(),
  field_key text not null,
  field_label text not null,
  is_required boolean not null default false,
  is_enabled boolean not null default true,
  display_order int default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Deduplicate before adding unique constraint
delete from employee_field_settings
where ctid not in (
  select min(ctid) from employee_field_settings group by field_key
);

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'employee_field_settings_key_unique'
  ) then
    alter table employee_field_settings add constraint employee_field_settings_key_unique unique (field_key);
  end if;
end $$;

-- Seed default employee fields
insert into employee_field_settings (field_key, field_label, is_required, is_enabled, display_order)
values
  ('kh_name', 'Khmer Name', false, true, 1),
  ('nssf_number', 'NSSF Number', false, true, 2),
  ('passport_number', 'Passport Number', false, true, 3),
  ('driving_license', 'Driving License', false, true, 4),
  ('bank_account', 'Bank Account Info', false, true, 5),
  ('emergency_contact', 'Emergency Contact', false, true, 6),
  ('biometric_id', 'Biometric User ID', false, true, 7),
  ('tax_salary', 'Tax Salary', false, true, 8)
on conflict (field_key) do nothing;

-- 4. Add permission column to app_roles
alter table app_roles add column if not exists employee_manage_settings boolean not null default false;

-- 5. Enable RLS
alter table employee_settings enable row level security;
alter table employee_rate_items enable row level security;
alter table employee_field_settings enable row level security;

-- employee_settings policies
drop policy if exists "Authenticated users can read employee_settings" on employee_settings;
create policy "Authenticated users can read employee_settings"
  on employee_settings for select using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can insert employee_settings" on employee_settings;
create policy "Authenticated users can insert employee_settings"
  on employee_settings for insert with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can update employee_settings" on employee_settings;
create policy "Authenticated users can update employee_settings"
  on employee_settings for update using (auth.role() = 'authenticated');

-- employee_rate_items policies
drop policy if exists "Authenticated users can read employee_rate_items" on employee_rate_items;
create policy "Authenticated users can read employee_rate_items"
  on employee_rate_items for select using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can insert employee_rate_items" on employee_rate_items;
create policy "Authenticated users can insert employee_rate_items"
  on employee_rate_items for insert with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can update employee_rate_items" on employee_rate_items;
create policy "Authenticated users can update employee_rate_items"
  on employee_rate_items for update using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can delete employee_rate_items" on employee_rate_items;
create policy "Authenticated users can delete employee_rate_items"
  on employee_rate_items for delete using (auth.role() = 'authenticated');

-- employee_field_settings policies
drop policy if exists "Authenticated users can read employee_field_settings" on employee_field_settings;
create policy "Authenticated users can read employee_field_settings"
  on employee_field_settings for select using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can insert employee_field_settings" on employee_field_settings;
create policy "Authenticated users can insert employee_field_settings"
  on employee_field_settings for insert with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can update employee_field_settings" on employee_field_settings;
create policy "Authenticated users can update employee_field_settings"
  on employee_field_settings for update using (auth.role() = 'authenticated');

-- -----------------------------------------------------------------------------
-- 132/210  20260916210000_warning_settings
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Warning Settings Migration
-- Configurable Warning Types with Alert Days & Role-based Access Control
-- =========================================================================

-- 1. Create warning_types table
create table if not exists warning_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  alert_days_after int not null default 0,
  stop_alert_days int not null default 0,
  remark text default '',
  status text not null default 'active' check (status in ('active', 'inactive')),
  display_order int default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Deduplicate before adding unique constraint if table already existed
delete from warning_types
where ctid not in (
  select min(ctid) from warning_types group by name
);

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'warning_types_name_unique'
  ) then
    alter table warning_types add constraint warning_types_name_unique unique (name);
  end if;
end $$;

-- 2. Add permission column to app_roles
alter table app_roles add column if not exists disciplinary_manage_settings boolean not null default false;

-- 3. Seed default warning types matching business specifications
insert into warning_types (name, alert_days_after, stop_alert_days, remark, display_order, status)
values
  ('Instruction', 3, 1, 'For minor mistkes!', 1, 'active'),
  ('Verbal', 7, 3, 'A verbal warning is a disciplinary action issued to employees to improve or change their work or behavior in the workplace.', 2, 'active'),
  ('First Written', 7, 3, 'A written warning is a serious disciplinary action taken in a form of documentation.', 3, 'active'),
  ('Second Written', 7, 3, 'The employment contract shall be ended if no improvement.', 4, 'active'),
  ('Final Warning', 7, 7, 'Final warning', 5, 'active'),
  ('Notice', 0, 0, '', 6, 'active'),
  ('Suspense', 0, 0, '', 7, 'active')
on conflict (name) do nothing;

-- 4. Enable RLS
alter table warning_types enable row level security;

drop policy if exists "Authenticated users can read warning_types" on warning_types;
create policy "Authenticated users can read warning_types"
  on warning_types for select using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can insert warning_types" on warning_types;
create policy "Authenticated users can insert warning_types"
  on warning_types for insert with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can update warning_types" on warning_types;
create policy "Authenticated users can update warning_types"
  on warning_types for update using (auth.role() = 'authenticated');

drop policy if exists "Authenticated users can delete warning_types" on warning_types;
create policy "Authenticated users can delete warning_types"
  on warning_types for delete using (auth.role() = 'authenticated');

-- -----------------------------------------------------------------------------
-- 133/210  20260916220000_allow_voided_disciplinary_status
-- -----------------------------------------------------------------------------
-- Allow 'voided' and 'void' status in disciplinary_records
alter table disciplinary_records drop constraint if exists disciplinary_records_status_check;
alter table disciplinary_records add constraint disciplinary_records_status_check 
  check (status in ('open','in_progress','resolved','escalated','closed','voided','void'));

-- -----------------------------------------------------------------------------
-- 134/210  20260916230000_add_show_identity_to_complaints
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Complaints & Suggestions Management
-- Creates complaints_suggestions table if not exists, or adds columns
-- =========================================================================

create table if not exists complaints_suggestions (
  id                  uuid primary key default gen_random_uuid(),
  branch_id           uuid references branches(id) on delete cascade,
  employee_id         uuid references employees(id) on delete set null,
  type                text not null check (type in ('complaint', 'suggestion', 'grievance')),
  entry_date          date not null default current_date,
  target_to           text not null,
  target_category     text default 'Employee',
  show_identity       boolean default true,
  subject             text not null,
  details             text not null,
  suggestion          text,
  remark              text,
  status              text not null default 'pending' check (status in ('pending', 'in_review', 'resolved', 'dismissed')),
  attachment_url      text,
  attachment_name     text,
  recorded_by         text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- In case table already existed previously without the new columns:
alter table complaints_suggestions
  add column if not exists show_identity boolean default true,
  add column if not exists target_category text default 'Employee';

-- Indexes
create index if not exists idx_complaints_suggestions_branch_id   on complaints_suggestions(branch_id);
create index if not exists idx_complaints_suggestions_employee_id on complaints_suggestions(employee_id);
create index if not exists idx_complaints_suggestions_type        on complaints_suggestions(type);
create index if not exists idx_complaints_suggestions_status      on complaints_suggestions(status);
create index if not exists idx_complaints_suggestions_entry_date  on complaints_suggestions(entry_date desc);

-- Enable RLS
alter table complaints_suggestions enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'complaints_suggestions' and policyname = 'Authenticated users can read complaints_suggestions') then
    create policy "Authenticated users can read complaints_suggestions" on complaints_suggestions for select using (auth.role() = 'authenticated');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'complaints_suggestions' and policyname = 'Authenticated users can insert complaints_suggestions') then
    create policy "Authenticated users can insert complaints_suggestions" on complaints_suggestions for insert with check (auth.role() = 'authenticated');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'complaints_suggestions' and policyname = 'Authenticated users can update complaints_suggestions') then
    create policy "Authenticated users can update complaints_suggestions" on complaints_suggestions for update using (auth.role() = 'authenticated');
  end if;
  if not exists (select 1 from pg_policies where tablename = 'complaints_suggestions' and policyname = 'Authenticated users can delete complaints_suggestions') then
    create policy "Authenticated users can delete complaints_suggestions" on complaints_suggestions for delete using (auth.role() = 'authenticated');
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 135/210  20260917090000_advance_bu_ceo_requisitions
-- -----------------------------------------------------------------------------
-- Auto-advance requisitions created by BU CEO Admin / Branch Admin that are currently stuck at Stage 1
-- Move to Stage 2: HR Manager Review (pending_hr_review) and populate branch_approved_by & branch_approved_at

update hiring_requests
set
  status = 'pending_hr_review',
  branch_approved_by = coalesce(branch_approved_by, requested_by_name || ' (BU CEO Admin · ' || coalesce(business_unit, 'Business Unit') || ')'),
  branch_approved_at = coalesce(branch_approved_at, created_at, now()),
  stage_entered_at = coalesce(stage_entered_at, now())
where requisition_id = 'REQ-2026-0021'
   or (
     (status = 'pending' or status = 'pending_branch_review')
     and branch_approved_by is null
     and (
       requested_by_email = '0882446786@phone.hrmsystem.local'
       or requested_by_name ilike '%James HI%'
     )
   );

-- -----------------------------------------------------------------------------
-- 136/210  20260917100000_overtime_records
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.overtime_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  overtime_type TEXT NOT NULL DEFAULT 'Normal Overtime (1.5x)',
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  time_in TIME NOT NULL,
  time_out TIME NOT NULL,
  break_minutes INTEGER NOT NULL DEFAULT 0,
  overtime_hours NUMERIC(5,2) NOT NULL DEFAULT 0,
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

ALTER TABLE public.overtime_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all authenticated read overtime_records" ON public.overtime_records;
CREATE POLICY "Allow all authenticated read overtime_records" ON public.overtime_records
  FOR SELECT TO authenticated USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Allow all authenticated insert overtime_records" ON public.overtime_records;
CREATE POLICY "Allow all authenticated insert overtime_records" ON public.overtime_records
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all authenticated update overtime_records" ON public.overtime_records;
CREATE POLICY "Allow all authenticated update overtime_records" ON public.overtime_records
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all authenticated delete overtime_records" ON public.overtime_records;
CREATE POLICY "Allow all authenticated delete overtime_records" ON public.overtime_records
  FOR DELETE TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_overtime_employee_id ON public.overtime_records(employee_id);
CREATE INDEX IF NOT EXISTS idx_overtime_branch_id ON public.overtime_records(branch_id);
CREATE INDEX IF NOT EXISTS idx_overtime_from_date ON public.overtime_records(from_date);

-- -----------------------------------------------------------------------------
-- 137/210  20260917110000_holidays
-- -----------------------------------------------------------------------------
-- Create holidays table for Cambodia Labor Law & Company holidays
CREATE TABLE IF NOT EXISTS public.holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  name TEXT NOT NULL,
  local_name TEXT,
  year INTEGER NOT NULL,
  is_paid BOOLEAN NOT NULL DEFAULT true,
  branch_id UUID REFERENCES public.branches(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all authenticated read holidays" ON public.holidays;
CREATE POLICY "Allow all authenticated read holidays" ON public.holidays
  FOR SELECT TO authenticated USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Allow all authenticated insert holidays" ON public.holidays;
CREATE POLICY "Allow all authenticated insert holidays" ON public.holidays
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all authenticated update holidays" ON public.holidays;
CREATE POLICY "Allow all authenticated update holidays" ON public.holidays
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all authenticated delete holidays" ON public.holidays;
CREATE POLICY "Allow all authenticated delete holidays" ON public.holidays
  FOR DELETE TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_holidays_date ON public.holidays(date);
CREATE INDEX IF NOT EXISTS idx_holidays_year ON public.holidays(year);
CREATE INDEX IF NOT EXISTS idx_holidays_branch_id ON public.holidays(branch_id);

-- -----------------------------------------------------------------------------
-- 138/210  20260918150000_biometric_device_offline_alerts
-- -----------------------------------------------------------------------------
-- Migration: Add offline alert tracking columns to biometric_devices and settings to system_settings

-- 1. Add alert tracking columns to biometric_devices
ALTER TABLE public.biometric_devices
  ADD COLUMN IF NOT EXISTS alerted_offline BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS last_offline_alert_at TIMESTAMPTZ;

-- 2. Insert default settings if they do not exist
INSERT INTO public.system_settings (key, value, type, updated_at)
VALUES 
  ('biometric_offline_alert_enabled', 'true', 'boolean', NOW()),
  ('biometric_offline_threshold_minutes', '60', 'number', NOW())
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 139/210  20260919020000_leave_tiered_permissions
-- -----------------------------------------------------------------------------
-- Migration: Add granular leave endorsement and approval permissions to app_roles
ALTER TABLE public.app_roles
  ADD COLUMN IF NOT EXISTS leave_manager_endorse boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS leave_bu_admin_endorse boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.app_roles.leave_manager_endorse IS 'Stage 1: Can review & endorse leave applications for direct team members';
COMMENT ON COLUMN public.app_roles.leave_bu_admin_endorse IS 'Stage 1: Can review & endorse leave applications for Department Managers at BU level';
COMMENT ON COLUMN public.app_roles.leave_approve IS 'Stage 2: Can grant final HR Division authorization for all leave requests';

-- -----------------------------------------------------------------------------
-- 140/210  20260919_create_leave_types
-- -----------------------------------------------------------------------------
-- Migration: Create custom leave types table for Leave Settings
CREATE TABLE IF NOT EXISTS public.leave_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  period_type text NOT NULL DEFAULT 'daily' CHECK (period_type IN ('daily', 'hourly')),
  rate numeric NOT NULL DEFAULT 1.0,
  allow_compensatory boolean NOT NULL DEFAULT false,
  is_unpaid boolean NOT NULL DEFAULT false,
  eligible_for text NOT NULL DEFAULT 'both' CHECK (eligible_for IN ('both', 'male', 'female')),
  excluded_contract_types text[] NOT NULL DEFAULT '{}',
  request_in_advance boolean NOT NULL DEFAULT false,
  require_attachment boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.leave_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "leave_types_select" ON public.leave_types
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "leave_types_insert" ON public.leave_types
  FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "leave_types_update" ON public.leave_types
  FOR UPDATE TO authenticated USING (true);

CREATE POLICY "leave_types_delete" ON public.leave_types
  FOR DELETE TO authenticated USING (true);

-- Seed standard leave types
INSERT INTO public.leave_types (code, name, period_type, rate, allow_compensatory, is_unpaid, eligible_for, request_in_advance, require_attachment)
VALUES
  ('AL', 'Annual Leave (ការឈប់សម្រាកប្រចាំឆ្នាំ)', 'daily', 1.0, false, false, 'both', false, false),
  ('SL', 'Sick Leave (ការឈប់សម្រាកដោយជំងឺ)', 'daily', 1.0, false, false, 'both', false, true),
  ('UL', 'Unpaid Leave (ការឈប់សម្រាកគ្មានប្រាក់ឈ្នួល)', 'daily', 1.0, false, true, 'both', true, false),
  ('CL', 'Compensatory Leave (ផ្ទេរថ្ងៃបុណ្យ/ឈប់សម្រាក)', 'daily', 1.0, true, false, 'both', false, false),
  ('ML', 'Maternity Leave (ការឈប់សម្រាកលំហែមាតុភាព)', 'daily', 1.0, false, false, 'female', true, true),
  ('SP', 'Special Leave (ការឈប់សម្រាកពិសេសច្បាប់ការងារ)', 'daily', 1.0, false, false, 'both', false, true)
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 141/210  20260922000000_add_missing_document_and_contract_tables
-- -----------------------------------------------------------------------------
-- document_folders and employment_contracts exist in production and are used by
-- the app (src/), but were never created by any migration (added ad hoc at some
-- point, like the candidates NSSF columns in 20260915120000). Captured here from
-- the live schema so a from-scratch environment has them too.

CREATE TABLE IF NOT EXISTS public.document_folders (
    id text NOT NULL,
    label text NOT NULL,
    icon text DEFAULT 'ri-folder-line'::text NOT NULL,
    color text DEFAULT 'text-blue-600'::text NOT NULL,
    bg text DEFAULT 'bg-blue-50'::text NOT NULL,
    description text,
    is_system boolean DEFAULT false,
    sort_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    parent_id text,
    branch_id uuid,
    CONSTRAINT document_folders_pkey PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS idx_document_folders_branch_id ON public.document_folders USING btree (branch_id);

ALTER TABLE public.document_folders
    DROP CONSTRAINT IF EXISTS document_folders_branch_id_fkey,
    ADD CONSTRAINT document_folders_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE public.document_folders
    DROP CONSTRAINT IF EXISTS document_folders_parent_id_fkey,
    ADD CONSTRAINT document_folders_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.document_folders(id) ON DELETE CASCADE;

ALTER TABLE public.document_folders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all read document_folders" ON public.document_folders;
CREATE POLICY "Allow all read document_folders" ON public.document_folders FOR SELECT USING (true);
DROP POLICY IF EXISTS "Allow all insert document_folders" ON public.document_folders;
CREATE POLICY "Allow all insert document_folders" ON public.document_folders FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Allow all update document_folders" ON public.document_folders;
CREATE POLICY "Allow all update document_folders" ON public.document_folders FOR UPDATE USING (true);
DROP POLICY IF EXISTS "Allow all delete document_folders" ON public.document_folders;
CREATE POLICY "Allow all delete document_folders" ON public.document_folders FOR DELETE USING (true);

CREATE TABLE IF NOT EXISTS public.employment_contracts (
    id text NOT NULL,
    contract_number text NOT NULL,
    candidate_id uuid,
    job_posting_id uuid,
    branch_id uuid,
    offer_id uuid,
    candidate_name text NOT NULL,
    candidate_email text,
    position_title text NOT NULL,
    department text NOT NULL,
    business_unit_name text NOT NULL,
    offer_reference text,
    contract_type text DEFAULT 'probationary'::text NOT NULL,
    start_date text NOT NULL,
    end_date text,
    probation_months integer DEFAULT 3,
    monthly_salary numeric DEFAULT 0,
    currency text DEFAULT 'USD'::text,
    work_schedule text,
    work_location text,
    contract_url text,
    signed_contract_url text,
    status text DEFAULT 'draft'::text NOT NULL,
    created_by_name text NOT NULL,
    hr_reviewer_name text,
    hr_reviewed_at timestamp with time zone,
    hr_review_notes text,
    hr_director_name text,
    hr_director_approved_at timestamp with time zone,
    hr_director_notes text,
    chairwoman_name text,
    chairwoman_approved_at timestamp with time zone,
    chairwoman_notes text,
    issued_at timestamp with time zone,
    issued_by_name text,
    signed_at timestamp with time zone,
    signed_by_candidate boolean DEFAULT false,
    signed_by_company boolean DEFAULT false,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by uuid,
    CONSTRAINT employment_contracts_pkey PRIMARY KEY (id),
    CONSTRAINT employment_contracts_contract_number_key UNIQUE (contract_number)
);

ALTER TABLE public.employment_contracts
    DROP CONSTRAINT IF EXISTS employment_contracts_candidate_id_fkey,
    ADD CONSTRAINT employment_contracts_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.candidates(id) ON DELETE CASCADE;

ALTER TABLE public.employment_contracts
    DROP CONSTRAINT IF EXISTS employment_contracts_offer_id_fkey,
    ADD CONSTRAINT employment_contracts_offer_id_fkey FOREIGN KEY (offer_id) REFERENCES public.offer_letters(id) ON DELETE SET NULL;

ALTER TABLE public.employment_contracts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all on employment_contracts" ON public.employment_contracts;
CREATE POLICY "Allow all on employment_contracts" ON public.employment_contracts USING (true) WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- 142/210  20260922010000_add_missing_drift_columns
-- -----------------------------------------------------------------------------
-- Schema drift cleanup: these columns exist in production (added ad hoc, outside
-- of migrations, over time) but were never captured anywhere in migration
-- history. Captured here from the live schema (types, defaults and the
-- branch_id/shift_id foreign keys all confirmed against production) so a
-- from-scratch environment matches it.

alter table announcements
  add column if not exists branch_id uuid references branches(id) on delete set null;

alter table attendance_records
  add column if not exists clock_in_accuracy_m double precision,
  add column if not exists clock_in_branch_id uuid references branches(id) on delete set null,
  add column if not exists clock_in_latitude double precision,
  add column if not exists clock_in_longitude double precision,
  add column if not exists clock_out_accuracy_m double precision,
  add column if not exists clock_out_branch_id uuid references branches(id) on delete set null,
  add column if not exists clock_out_latitude double precision,
  add column if not exists clock_out_longitude double precision,
  add column if not exists current_status text,
  add column if not exists early_checkout_reason text,
  add column if not exists shift_id uuid references shifts(id) on delete set null;

alter table audit_logs
  add column if not exists branch_id uuid references branches(id) on delete set null;

alter table benefit_plans
  add column if not exists branch_id uuid references branches(id) on delete set null;

alter table branches
  add column if not exists updated_at timestamptz not null default now();

alter table candidates
  add column if not exists allowance text,
  add column if not exists bank_account_number text,
  add column if not exists bank_name text,
  add column if not exists bu_full_name text,
  add column if not exists code_bu text,
  add column if not exists contract_type text,
  add column if not exists current_address text,
  add column if not exists department text,
  add column if not exists division text,
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_phone_number text,
  add column if not exists employment_type text,
  add column if not exists fdc_end_date date,
  add column if not exists handle_bu text,
  add column if not exists hiring_info jsonb default '{}'::jsonb,
  add column if not exists hiring_status text,
  add column if not exists line_manager text,
  add column if not exists marital_status text,
  add column if not exists national_id_number text,
  add column if not exists position text,
  add column if not exists site text,
  add column if not exists start_date date,
  add column if not exists tax_method text,
  add column if not exists total_working_days text,
  add column if not exists working_hour text,
  add column if not exists working_location text;

alter table documents
  add column if not exists branch_id uuid references branches(id) on delete set null;

alter table employees
  add column if not exists hiring_info jsonb default '{}'::jsonb,
  add column if not exists shift_id uuid references shifts(id) on delete set null;

alter table notifications
  add column if not exists branch_id uuid references branches(id) on delete cascade;

alter table shifts
  add column if not exists break_end time,
  add column if not exists break_start time,
  add column if not exists early_leave_grace_minutes integer default 15,
  add column if not exists late_grace_minutes integer default 15,
  add column if not exists required_hours numeric(4,1) default 8,
  add column if not exists working_days integer[] default array[1,2,3,4,5,6];

alter table tools
  add column if not exists branch_id uuid references branches(id) on delete set null;

alter table unity_apps
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by text;

-- -----------------------------------------------------------------------------
-- 143/210  20260922020000_expand_audit_logs_module_check
-- -----------------------------------------------------------------------------
-- audit_logs.module's check constraint only listed the modules known when the
-- table was created. Production has been logging several more (announcements,
-- attendance, disciplinary, meeting_rooms, performance) that were never added
-- here, which blocks any data-only restore of real audit_logs rows.
alter table audit_logs drop constraint if exists audit_logs_module_check;
alter table audit_logs add constraint audit_logs_module_check
  check (module in (
    'hire','leave','payroll','onboarding','employees','offboard','it','finance',
    'benefits','tools','unity','branches','settings',
    'announcements','attendance','disciplinary','meeting_rooms','performance'
  ));

-- -----------------------------------------------------------------------------
-- 144/210  20260922030000_sync_audit_logs_checks_with_production
-- -----------------------------------------------------------------------------
-- The previous migration (20260922020000) guessed the module list from
-- observed data. Replacing both checks here with the exact definitions
-- read directly from production's pg_constraint, so there's no more
-- guessing involved.
alter table audit_logs drop constraint if exists audit_logs_action_check;
alter table audit_logs add constraint audit_logs_action_check
  check (action = any (array['created','updated','approved','rejected','deleted','processed','cancelled']));

alter table audit_logs drop constraint if exists audit_logs_module_check;
alter table audit_logs add constraint audit_logs_module_check
  check (module = any (array[
    'hire','leave','payroll','onboarding','employees','offboard','it','finance',
    'benefits','tools','unity','branches','settings','meeting_rooms','documents',
    'attendance','performance','announcements','disciplinary','tasks','shifts','reports'
  ]));

-- attendance_records.current_status (added in 20260922010000) has a check
-- constraint in production that was never captured either.
alter table attendance_records drop constraint if exists attendance_records_current_status_check;
alter table attendance_records add constraint attendance_records_current_status_check
  check (current_status = any (array['working','on_break','outside_work','outside_location','checked_out','absent']));

-- documents.file_type's check constraint, also never captured by a migration.
alter table documents drop constraint if exists documents_file_type_check;
alter table documents add constraint documents_file_type_check
  check (file_type = any (array[
    'pdf','doc','docx','xls','xlsx','csv','ppt','pptx','jpg','jpeg','png','gif',
    'webp','svg','txt','md','json','zip','rar','mp4','mp3'
  ]));

-- -----------------------------------------------------------------------------
-- 145/210  20260923000000_add_rate_limiting
-- -----------------------------------------------------------------------------
-- Rate Limiting Table and Atomic Rate Limit Check Function
-- Protects Supabase Edge Functions and API endpoints against spam, DoS, and brute-force attacks.

create table if not exists public.rate_limits (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  created_at timestamptz not null default now()
);

-- Optimize queries for key and time windows
create index if not exists idx_rate_limits_key_created on public.rate_limits (key, created_at desc);

-- Restrict direct access to service role only
alter table public.rate_limits enable row level security;

create policy "Service role full access on rate_limits"
  on public.rate_limits
  for all
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- Atomic check-and-record function
create or replace function public.check_rate_limit(
  p_key text,
  p_max_requests int,
  p_window_seconds int
)
returns table(allowed boolean, current_count int, retry_after_seconds int)
language plpgsql
security definer
as $$
declare
  v_count int;
  v_oldest timestamptz;
  v_window_start timestamptz := now() - (p_window_seconds || ' seconds')::interval;
begin
  -- Prune entries older than 2x the window to maintain high performance
  delete from public.rate_limits
  where key = p_key and created_at < (now() - ((p_window_seconds * 2) || ' seconds')::interval);

  -- Count recent requests within the window
  select count(*), min(created_at)
  into v_count, v_oldest
  from public.rate_limits
  where key = p_key and created_at >= v_window_start;

  -- If limit reached or exceeded, return not allowed and time to wait
  if v_count >= p_max_requests then
    return query select 
      false, 
      v_count, 
      greatest(1, ceil(extract(epoch from (v_oldest + (p_window_seconds || ' seconds')::interval - now())))::int);
    return;
  end if;

  -- Under limit: record request and allow
  insert into public.rate_limits (key) values (p_key);

  return query select true, v_count + 1, 0;
end;
$$;

-- Periodic cleanup helper for background cron if desired
create or replace function public.cleanup_stale_rate_limits()
returns void
language sql
security definer
as $$
  delete from public.rate_limits
  where created_at < now() - interval '24 hours';
$$;

-- -----------------------------------------------------------------------------
-- 146/210  20260925180000_create_schedule_templates
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Schedule Templates & Shift Definitions Migration
-- =========================================================================

-- 1. Extend shifts table with code and rule fields if not present
ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS time_table JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS tolerance_rules JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS must_mark_check_in BOOLEAN DEFAULT true;
ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS must_mark_check_out BOOLEAN DEFAULT true;
ALTER TABLE public.shifts ADD COLUMN IF NOT EXISTS is_overnight BOOLEAN DEFAULT false;

-- 2. Create schedule_templates table
CREATE TABLE IF NOT EXISTS public.schedule_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  site_id UUID REFERENCES public.work_locations(id) ON DELETE SET NULL,
  site_name TEXT DEFAULT 'All',
  monday TEXT NOT NULL DEFAULT 'OFF',
  tuesday TEXT NOT NULL DEFAULT 'OFF',
  wednesday TEXT NOT NULL DEFAULT 'OFF',
  thursday TEXT NOT NULL DEFAULT 'OFF',
  friday TEXT NOT NULL DEFAULT 'OFF',
  saturday TEXT NOT NULL DEFAULT 'OFF',
  sunday TEXT NOT NULL DEFAULT 'OFF',
  days JSONB DEFAULT '{}'::jsonb,
  remark TEXT,
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Disabled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

ALTER TABLE public.schedule_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all authenticated read schedule_templates" ON public.schedule_templates;
CREATE POLICY "Allow all authenticated read schedule_templates" ON public.schedule_templates
  FOR SELECT TO authenticated USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "Allow all authenticated insert schedule_templates" ON public.schedule_templates;
CREATE POLICY "Allow all authenticated insert schedule_templates" ON public.schedule_templates
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all authenticated update schedule_templates" ON public.schedule_templates;
CREATE POLICY "Allow all authenticated update schedule_templates" ON public.schedule_templates
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all authenticated delete schedule_templates" ON public.schedule_templates;
CREATE POLICY "Allow all authenticated delete schedule_templates" ON public.schedule_templates
  FOR DELETE TO authenticated USING (true);

-- 3. Create schedule_template_assignments table
CREATE TABLE IF NOT EXISTS public.schedule_template_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.schedule_templates(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_template_employee UNIQUE (template_id, employee_id)
);

ALTER TABLE public.schedule_template_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all authenticated read schedule_template_assignments" ON public.schedule_template_assignments;
CREATE POLICY "Allow all authenticated read schedule_template_assignments" ON public.schedule_template_assignments
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow all authenticated insert schedule_template_assignments" ON public.schedule_template_assignments;
CREATE POLICY "Allow all authenticated insert schedule_template_assignments" ON public.schedule_template_assignments
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all authenticated delete schedule_template_assignments" ON public.schedule_template_assignments;
CREATE POLICY "Allow all authenticated delete schedule_template_assignments" ON public.schedule_template_assignments
  FOR DELETE TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS idx_sta_template_id ON public.schedule_template_assignments(template_id);
CREATE INDEX IF NOT EXISTS idx_sta_employee_id ON public.schedule_template_assignments(employee_id);

-- -----------------------------------------------------------------------------
-- 147/210  20260928160000_hiring_requests_delete_policy
-- -----------------------------------------------------------------------------
-- Add DELETE policy on hiring_requests for authenticated users so hard deletion also works
do $$
begin
  if not exists (
    select 1 from pg_policies 
    where tablename = 'hiring_requests' and policyname = 'Allow delete hiring_requests for authenticated users'
  ) then
    create policy "Allow delete hiring_requests for authenticated users"
      on hiring_requests for delete
      to authenticated
      using (true);
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 148/210  20260928170000_add_category_to_app_roles
-- -----------------------------------------------------------------------------
-- Add category column to app_roles to support role positions organized under canonical categories
alter table public.app_roles add column if not exists category text;

-- Initialize canonical categories for existing roles
update public.app_roles set category = 'super_admin' where is_admin = true or lower(name) = 'super admin';
update public.app_roles set category = 'chairperson' where lower(name) like '%chair%';
update public.app_roles set category = 'line_manager' where lower(name) like '%line%manager%' or lower(name) like '%supervisor%';
update public.app_roles set category = 'employee' where (lower(name) like '%employee%' or lower(name) like '%staff%') and category is null;
update public.app_roles set category = 'admin' where category is null;

-- -----------------------------------------------------------------------------
-- 149/210  20260929110000_add_company_profile_to_branches
-- -----------------------------------------------------------------------------
-- Migration: Add Complete Company Profile Structure to branches table
-- Structured sections matching enterprise Company Profile:
-- 1. COMPANY INFO (logo, company name, registration no, VAT no, industry, domain, currency, rounding digit)
-- 2. PHYSICAL ADDRESS INFO (address, city, province, postal code, country)
-- 3. MAILING ADDRESS INFO (address, city, province, postal code, country)
-- 4. CONTACT INFO (phone number, email, website)
-- 5. TIMEZONE INFO (time zone)
-- 6. LEGAL INFO (tax number, legal name, business activity, address, phone number, email)

ALTER TABLE public.branches
  -- Company Info
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS registration_no text,
  ADD COLUMN IF NOT EXISTS vat_no text,
  ADD COLUMN IF NOT EXISTS industry text,
  ADD COLUMN IF NOT EXISTS domain text,
  ADD COLUMN IF NOT EXISTS currency text DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS rounding_digit integer DEFAULT 2,

  -- Physical Address Info
  ADD COLUMN IF NOT EXISTS physical_address text,
  ADD COLUMN IF NOT EXISTS physical_city text,
  ADD COLUMN IF NOT EXISTS physical_province text,
  ADD COLUMN IF NOT EXISTS physical_postal_code text,
  ADD COLUMN IF NOT EXISTS physical_country text,

  -- Mailing Address Info
  ADD COLUMN IF NOT EXISTS mailing_address text,
  ADD COLUMN IF NOT EXISTS mailing_city text,
  ADD COLUMN IF NOT EXISTS mailing_province text,
  ADD COLUMN IF NOT EXISTS mailing_postal_code text,
  ADD COLUMN IF NOT EXISTS mailing_country text,

  -- Contact Info
  ADD COLUMN IF NOT EXISTS phone_number text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS website text,

  -- Timezone Info
  ADD COLUMN IF NOT EXISTS time_zone text DEFAULT 'SE Asia Standard Time',

  -- Legal Info
  ADD COLUMN IF NOT EXISTS legal_tax_number text,
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS legal_business_activity text,
  ADD COLUMN IF NOT EXISTS legal_address text,
  ADD COLUMN IF NOT EXISTS legal_phone_number text,
  ADD COLUMN IF NOT EXISTS legal_email text;

-- -----------------------------------------------------------------------------
-- 150/210  20260929160000_add_site_profile_columns_to_work_locations
-- -----------------------------------------------------------------------------
-- Migration: Add enterprise site profile structure to work_locations table
-- Matching enterprise BU Sites structure:
-- 1. SITE INFO (site_name/name, site_type, company_name)
-- 2. ADDRESS INFO (address, city, province, postal_code, country)
-- 3. CONTACT INFO (phone_number, email, website)
-- 4. STATUS (active, disabled)

ALTER TABLE public.work_locations
  ADD COLUMN IF NOT EXISTS site_type text DEFAULT 'Store',
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS city text DEFAULT 'Phnom Penh',
  ADD COLUMN IF NOT EXISTS province text,
  ADD COLUMN IF NOT EXISTS postal_code text,
  ADD COLUMN IF NOT EXISTS country text DEFAULT 'Cambodia',
  ADD COLUMN IF NOT EXISTS phone_number text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'active';

-- -----------------------------------------------------------------------------
-- 151/210  20260929170000_create_departments_table
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Departments Table & Migration
-- Supports hierarchical departments with Parent Department, Head of Department,
-- Sort Order, Status, and Branch scoping.
-- =========================================================================

create table if not exists departments (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid references branches(id) on delete cascade,
  name text not null,
  parent_department_id uuid references departments(id) on delete set null,
  parent_department_name text,
  head_of_department_id uuid references employees(id) on delete set null,
  head_of_department_name text,
  sort_order int not null default 0,
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Indexes
create index if not exists idx_departments_branch_id on departments(branch_id);
create index if not exists idx_departments_parent_id on departments(parent_department_id);
create index if not exists idx_departments_status on departments(status);
create index if not exists idx_departments_sort_order on departments(sort_order);

-- Enable RLS
alter table departments enable row level security;

-- RLS Policies
create policy "Allow all authenticated users to view departments"
  on departments for select
  to authenticated
  using (deleted_at is null);

create policy "Allow authenticated users to insert departments"
  on departments for insert
  to authenticated
  with check (true);

create policy "Allow authenticated users to update departments"
  on departments for update
  to authenticated
  using (true);

create policy "Allow authenticated users to delete departments"
  on departments for delete
  to authenticated
  using (true);

-- Seed default departments if table is empty
do $$
declare
  hr_id uuid;
begin
  if not exists (select 1 from departments limit 1) then
    -- Insert HR first so Administration can reference it as Parent
    insert into departments (name, sort_order, status)
    values ('HUMAN RESOURCES', 4, 'active')
    returning id into hr_id;

    insert into departments (name, parent_department_id, parent_department_name, sort_order, status)
    values ('ADMINISTRATION', hr_id, 'HUMAN RESOURCES', 1, 'active');

    insert into departments (name, sort_order, status) values
      ('BUSINESS DEVELOPMENT', 2, 'active'),
      ('FINANCE AND ACCOUNTING', 3, 'active'),
      ('INFORMATION TECHNOLOGY (IT)', 5, 'active'),
      ('INTERNAL AUDIT AND LOSS PREVENTION', 6, 'active'),
      ('MANAGEMENT', 7, 'active'),
      ('MARKETING', 8, 'active'),
      ('MERCHANDISE', 9, 'active'),
      ('OPERATIONS', 10, 'active'),
      ('OPERATIONS KITCHEN', 11, 'active');
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 152/210  20260929180000_create_positions_table
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Positions Table & Migration
-- Supports Position/Designation management with Tax Position, Status, and Branch scoping.
-- =========================================================================

create table if not exists positions (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid references branches(id) on delete cascade,
  name text not null,
  tax_position text,
  status text not null default 'active' check (status in ('active', 'disabled')),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Indexes
create index if not exists idx_positions_branch_id on positions(branch_id);
create index if not exists idx_positions_status on positions(status);
create index if not exists idx_positions_sort_order on positions(sort_order);

-- Enable RLS
alter table positions enable row level security;

-- RLS Policies
create policy "Allow all authenticated users to view positions"
  on positions for select
  to authenticated
  using (deleted_at is null);

create policy "Allow authenticated users to insert positions"
  on positions for insert
  to authenticated
  with check (true);

create policy "Allow authenticated users to update positions"
  on positions for update
  to authenticated
  using (true);

create policy "Allow authenticated users to delete positions"
  on positions for delete
  to authenticated
  using (true);

-- Seed initial positions if table is empty
do $$
begin
  if not exists (select 1 from positions limit 1) then
    insert into positions (name, sort_order, status) values
      ('ACM Grocery II', 1, 'active'),
      ('ACM-SF & Butchery', 2, 'active'),
      ('AP - Non Trade', 3, 'active'),
      ('Account Payable Executive', 4, 'active'),
      ('Account Payable Officer', 5, 'active'),
      ('Account Payable Supervisor', 6, 'active'),
      ('Account Receivable Executive', 7, 'active'),
      ('Account Receivable Officer', 8, 'active'),
      ('Accounting Assistant', 9, 'active'),
      ('Accounting Intern', 10, 'active'),
      ('Accounting Manager', 11, 'active'),
      ('Accounting Supervisor', 12, 'active'),
      ('Acting Assistant Store Manager', 13, 'active');
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 153/210  20260929190000_create_employee_types_table
-- -----------------------------------------------------------------------------
-- Migration: Create employee_types table with RLS and initial seed data
-- Matches the Employee Types management requirements

CREATE TABLE IF NOT EXISTS public.employee_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES public.branches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  deleted_at TIMESTAMPTZ
);

-- Enable RLS
ALTER TABLE public.employee_types ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Allow read access to authenticated users for employee_types"
  ON public.employee_types FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL);

CREATE POLICY "Allow insert access to authenticated users for employee_types"
  ON public.employee_types FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow update access to authenticated users for employee_types"
  ON public.employee_types FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow delete access to authenticated users for employee_types"
  ON public.employee_types FOR DELETE
  TO authenticated
  USING (true);

-- Indices
CREATE INDEX IF NOT EXISTS idx_employee_types_branch_id ON public.employee_types(branch_id);
CREATE INDEX IF NOT EXISTS idx_employee_types_status ON public.employee_types(status);
CREATE INDEX IF NOT EXISTS idx_employee_types_sort_order ON public.employee_types(sort_order);

-- Seed initial employee types if empty
INSERT INTO public.employee_types (name, sort_order, status)
SELECT name, sort_order, status FROM (
  VALUES
    ('FULL-TIME', 1, 'active'),
    ('HOD', 2, 'active'),
    ('INTERNSHIP', 3, 'active'),
    ('PART-TIME', 4, 'active')
) AS v(name, sort_order, status)
WHERE NOT EXISTS (SELECT 1 FROM public.employee_types LIMIT 1);

-- -----------------------------------------------------------------------------
-- 154/210  20260929200000_create_employee_levels_table
-- -----------------------------------------------------------------------------
-- Migration: Create employee_levels table with RLS and initial setup
-- Matches the Employee Levels management requirements

CREATE TABLE IF NOT EXISTS public.employee_levels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES public.branches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  remark TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  deleted_at TIMESTAMPTZ
);

-- Enable RLS
ALTER TABLE public.employee_levels ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Allow read access to authenticated users for employee_levels"
  ON public.employee_levels FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL);

CREATE POLICY "Allow insert access to authenticated users for employee_levels"
  ON public.employee_levels FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow update access to authenticated users for employee_levels"
  ON public.employee_levels FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow delete access to authenticated users for employee_levels"
  ON public.employee_levels FOR DELETE
  TO authenticated
  USING (true);

-- Indices
CREATE INDEX IF NOT EXISTS idx_employee_levels_branch_id ON public.employee_levels(branch_id);
CREATE INDEX IF NOT EXISTS idx_employee_levels_status ON public.employee_levels(status);
CREATE INDEX IF NOT EXISTS idx_employee_levels_sort_order ON public.employee_levels(sort_order);

-- -----------------------------------------------------------------------------
-- 155/210  20260929210000_create_contract_types_table
-- -----------------------------------------------------------------------------
-- Migration: Create contract_types table with RLS and initial seed data
-- Matches the Contract Types management requirements

CREATE TABLE IF NOT EXISTS public.contract_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES public.branches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  term TEXT NOT NULL DEFAULT 'None' CHECK (term IN ('None', 'Probation', 'FDC', 'UDC')),
  period_months INT,
  alert_days_before INT NOT NULL DEFAULT 30,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  deleted_at TIMESTAMPTZ
);

-- Enable RLS
ALTER TABLE public.contract_types ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Allow read access to authenticated users for contract_types"
  ON public.contract_types FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL);

CREATE POLICY "Allow insert access to authenticated users for contract_types"
  ON public.contract_types FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow update access to authenticated users for contract_types"
  ON public.contract_types FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow delete access to authenticated users for contract_types"
  ON public.contract_types FOR DELETE
  TO authenticated
  USING (true);

-- Indices
CREATE INDEX IF NOT EXISTS idx_contract_types_branch_id ON public.contract_types(branch_id);
CREATE INDEX IF NOT EXISTS idx_contract_types_status ON public.contract_types(status);
CREATE INDEX IF NOT EXISTS idx_contract_types_sort_order ON public.contract_types(sort_order);

-- Seed initial contract types matching system design
INSERT INTO public.contract_types (name, term, period_months, alert_days_before, sort_order, status)
SELECT name, term, period_months, alert_days_before, sort_order, status FROM (
  VALUES
    ('1-YEAR FDC', 'FDC', 12, 30, 1, 'active'),
    ('2-YEAR 3-MONTH FDC', 'FDC', 27, 60, 2, 'active'),
    ('2-YEAR FDC', 'FDC', 24, 60, 3, 'active'),
    ('3-MONTH FDC', 'FDC', 3, 15, 4, 'active'),
    ('3-YEAR FDC', 'FDC', 36, 60, 5, 'active'),
    ('5 YEARS FDC', 'FDC', 60, 30, 6, 'active'),
    ('PERMANENT (UDC)', 'UDC', NULL, 0, 7, 'active'),
    ('PROBATION', 'Probation', 3, 15, 8, 'active')
) AS v(name, term, period_months, alert_days_before, sort_order, status)
WHERE NOT EXISTS (SELECT 1 FROM public.contract_types LIMIT 1);

-- -----------------------------------------------------------------------------
-- 156/210  20260929220000_create_job_statuses_table
-- -----------------------------------------------------------------------------
-- Create job_statuses table for BU structure configuration
create table if not exists job_statuses (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid references branches(id) on delete cascade,
  name text not null,
  description text,
  sort_order int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  deleted_at timestamptz
);

-- Enable RLS
alter table job_statuses enable row level security;

-- Policies
create policy "Users can view job_statuses"
  on job_statuses for select
  using (true);

create policy "Admins can manage job_statuses"
  on job_statuses for all
  using (
    exists (
      select 1 from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
      and (ar.is_admin = true or ar.name in ('Super Admin', 'Admin', 'HR Manager'))
    )
  );

-- -----------------------------------------------------------------------------
-- 157/210  20260929230000_create_divisions_table
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Divisions Table & Migration
-- Supports executive division management with Head of Division, Status,
-- and Branch scoping (Empty by default, no sort_order).
-- =========================================================================

create table if not exists divisions (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid references branches(id) on delete cascade,
  name text not null,
  code text,
  head_of_division_id uuid references employees(id) on delete set null,
  head_of_division_name text,
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Indexes
create index if not exists idx_divisions_branch_id on divisions(branch_id);
create index if not exists idx_divisions_status on divisions(status);

-- Enable RLS
alter table divisions enable row level security;

-- Drop all previous policies
drop policy if exists "divisions_select" on divisions;
drop policy if exists "divisions_insert" on divisions;
drop policy if exists "divisions_update" on divisions;
drop policy if exists "divisions_delete" on divisions;
drop policy if exists "Allow all authenticated users to view divisions" on divisions;
drop policy if exists "Allow anon to view divisions" on divisions;
drop policy if exists "Allow authenticated users to insert divisions" on divisions;
drop policy if exists "Allow authenticated users to update divisions" on divisions;
drop policy if exists "Allow authenticated users to delete divisions" on divisions;

-- Permissive RLS policies (allow full CRUD without silent drops)
create policy "divisions_select" on divisions for select using (true);
create policy "divisions_insert" on divisions for insert with check (true);
create policy "divisions_update" on divisions for update using (true) with check (true);
create policy "divisions_delete" on divisions for delete using (true);

-- -----------------------------------------------------------------------------
-- 158/210  20260930050000_seed_employee_levels
-- -----------------------------------------------------------------------------
-- Migration: Seed default employee levels (Intern → Executive)
-- These are the BU-wide default levels visible on the BU page and Employee Directory filter.
-- Levels are global (branch_id IS NULL), so all BUs share them unless a BU overrides with
-- branch-specific entries.

INSERT INTO public.employee_levels (name, remark, status, sort_order)
VALUES
  ('Intern',    'Entry-level internship position',               'active', 1),
  ('Junior',    'Early-career employee with 0–2 years exp.',     'active', 2),
  ('Mid-level', 'Employee with 2–5 years relevant experience.',  'active', 3),
  ('Senior',    'Experienced employee with 5+ years.',           'active', 4),
  ('Lead',      'Technical or functional team lead.',            'active', 5),
  ('Manager',   'Department or team manager.',                   'active', 6),
  ('Director',  'Director-level leadership role.',               'active', 7),
  ('Executive', 'C-suite or executive leadership.',              'active', 8)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 159/210  20261002000000_fix_room_bookings_rls_and_permissions
-- -----------------------------------------------------------------------------
-- Fix RLS policies on room_bookings to allow authenticated employees,
-- phone-based accounts, and admins to submit, update, and manage bookings.

alter table room_bookings enable row level security;

-- 1. Select policy: all authenticated users can view active bookings
drop policy if exists "room_bookings_select" on room_bookings;
create policy "room_bookings_select" on room_bookings for select to authenticated using (true);

-- 2. Insert policy: all authenticated users can create / request reservations (status defaults to 'pending')
drop policy if exists "room_bookings_insert" on room_bookings;
create policy "room_bookings_insert" on room_bookings for insert to authenticated with check (true);

-- 3. Update policy: allow updating own bookings, or approving/rejecting if admin/approver
drop policy if exists "room_bookings_update" on room_bookings;
drop policy if exists "room_bookings_update_own_or_admin" on room_bookings;
create policy "room_bookings_update" on room_bookings for update to authenticated
  using (
    -- Any booking owner (via employee ID match or email/phone), or Super Admin / Role with approve capability
    booked_by in (
      select id from employees
      where lower(coalesce(email, '')) = lower(auth.jwt() ->> 'email')
         or regexp_replace(coalesce(phone, ''), '\D', '', 'g') = regexp_replace(replace(replace(coalesce(auth.jwt() ->> 'email', ''), '@phone.hrmsystem.local', ''), 'phone_', ''), '\D', '', 'g')
    )
    or public.is_super_admin()
    or exists (
      select 1 from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
      and (ar.is_admin = true or ar.allowed_modules @> '{"*"}' or ar.meeting_rooms_approve = true or ar.name in ('HR Manager', 'Super Admin', 'Admin'))
    )
  )
  with check (true);

-- 4. Delete policy: allow soft-delete / delete by creator, admin, or approver
drop policy if exists "room_bookings_delete" on room_bookings;
drop policy if exists "room_bookings_delete_own_or_admin" on room_bookings;
create policy "room_bookings_delete" on room_bookings for delete to authenticated
  using (
    booked_by in (
      select id from employees
      where lower(coalesce(email, '')) = lower(auth.jwt() ->> 'email')
         or regexp_replace(coalesce(phone, ''), '\D', '', 'g') = regexp_replace(replace(replace(coalesce(auth.jwt() ->> 'email', ''), '@phone.hrmsystem.local', ''), 'phone_', ''), '\D', '', 'g')
    )
    or public.is_super_admin()
    or exists (
      select 1 from user_role_assignments ura
      join app_roles ar on ar.id = ura.role_id
      where ura.user_id = auth.uid()
      and (ar.is_admin = true or ar.allowed_modules @> '{"*"}' or ar.meeting_rooms_approve = true or ar.name in ('HR Manager', 'Super Admin', 'Admin'))
    )
  );

-- -----------------------------------------------------------------------------
-- 160/210  20261003190000_fix_positions_rls_policies
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Fix Positions RLS Policies
-- Allow public, anon, and authenticated roles to perform full CRUD on positions
-- =========================================================================

-- Drop restrictive policies if they exist
drop policy if exists "Allow all authenticated users to view positions" on positions;
drop policy if exists "Allow authenticated users to insert positions" on positions;
drop policy if exists "Allow authenticated users to update positions" on positions;
drop policy if exists "Allow authenticated users to delete positions" on positions;
drop policy if exists "Allow all users to view positions" on positions;
drop policy if exists "Allow all users to insert positions" on positions;
drop policy if exists "Allow all users to update positions" on positions;
drop policy if exists "Allow all users to delete positions" on positions;

-- Create open RLS policies for public/anon/authenticated
create policy "Allow all users to view positions"
  on positions for select
  using (deleted_at is null);

create policy "Allow all users to insert positions"
  on positions for insert
  with check (true);

create policy "Allow all users to update positions"
  on positions for update
  using (true)
  with check (true);

create policy "Allow all users to delete positions"
  on positions for delete
  using (true);

-- Grant table permissions
grant all on table positions to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 161/210  20261004000000_add_image_url_to_meeting_rooms
-- -----------------------------------------------------------------------------
-- Add image_url to meeting_rooms table for storing AWS S3 photo URLs
ALTER TABLE IF EXISTS public.meeting_rooms
  ADD COLUMN IF NOT EXISTS image_url text DEFAULT NULL;

-- -----------------------------------------------------------------------------
-- 162/210  20261004180000_add_hiring_requisition_organization_and_contract_fields
-- -----------------------------------------------------------------------------
-- Add site, employee_level, contract_type, employee_type columns to hiring_requests table
ALTER TABLE hiring_requests
  ADD COLUMN IF NOT EXISTS site TEXT,
  ADD COLUMN IF NOT EXISTS employee_level TEXT,
  ADD COLUMN IF NOT EXISTS contract_type TEXT,
  ADD COLUMN IF NOT EXISTS employee_type TEXT;

CREATE INDEX IF NOT EXISTS idx_hiring_requests_employee_level ON hiring_requests(employee_level);
CREATE INDEX IF NOT EXISTS idx_hiring_requests_contract_type ON hiring_requests(contract_type);
CREATE INDEX IF NOT EXISTS idx_hiring_requests_site ON hiring_requests(site);

-- -----------------------------------------------------------------------------
-- 163/210  20261006090000_add_attendance_and_employee_performance_indexes
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Performance Indexes for Attendance & Employee Directory
-- =========================================================================

-- 1. ATTENDANCE RECORDS INDEXES
-- Optimizes: Filtering attendance by employee IDs (team / individual), ordered by date descending
CREATE INDEX IF NOT EXISTS idx_attendance_records_employee_date_active
  ON attendance_records (employee_id, date DESC)
  WHERE deleted_at IS NULL;

-- Optimizes: Range queries on dates (e.g. today, weekly, monthly logs)
CREATE INDEX IF NOT EXISTS idx_attendance_records_date_active
  ON attendance_records (date DESC)
  WHERE deleted_at IS NULL;

-- Optimizes: Branch-scoped attendance queries
CREATE INDEX IF NOT EXISTS idx_attendance_records_branch_date_active
  ON attendance_records (clock_in_branch_id, date DESC)
  WHERE deleted_at IS NULL;

-- Optimizes: Work site / location attendance queries
CREATE INDEX IF NOT EXISTS idx_attendance_records_work_location_active
  ON attendance_records (work_location_id, date DESC)
  WHERE deleted_at IS NULL;

-- Optimizes: Attendance status queries (late, ontime, absent, half_day)
CREATE INDEX IF NOT EXISTS idx_attendance_records_status_date_active
  ON attendance_records (status, date DESC)
  WHERE deleted_at IS NULL;


-- 2. EMPLOYEES (EMPLOYEE DIRECTORY) INDEXES
-- Optimizes: Branch employee listings sorted by first name
CREATE INDEX IF NOT EXISTS idx_employees_branch_active_name
  ON employees (branch_id, first_name, last_name)
  WHERE deleted_at IS NULL;

-- Optimizes: Overall employee alphabetical sorting
CREATE INDEX IF NOT EXISTS idx_employees_active_first_name
  ON employees (first_name, last_name)
  WHERE deleted_at IS NULL;

-- Optimizes: Biometric Device ID lookups
CREATE INDEX IF NOT EXISTS idx_employees_biometric_user_id
  ON employees (biometric_user_id)
  WHERE deleted_at IS NULL AND biometric_user_id IS NOT NULL;

-- Optimizes: Employee Code lookups
CREATE INDEX IF NOT EXISTS idx_employees_employee_code
  ON employees (employee_code)
  WHERE deleted_at IS NULL AND employee_code IS NOT NULL;

-- Optimizes: Line manager / Reports To hierarchy lookups
CREATE INDEX IF NOT EXISTS idx_employees_reports_to_active
  ON employees (reports_to)
  WHERE deleted_at IS NULL;

-- Optimizes: Department filtering
CREATE INDEX IF NOT EXISTS idx_employees_department_active
  ON employees (department)
  WHERE deleted_at IS NULL;

-- Optimizes: Division filtering
CREATE INDEX IF NOT EXISTS idx_employees_division_active
  ON employees (division)
  WHERE deleted_at IS NULL;

-- Optimizes: Status filtering (active, inactive, exited, suspended, onboarding)
CREATE INDEX IF NOT EXISTS idx_employees_status_active
  ON employees (status)
  WHERE deleted_at IS NULL;

-- Optimizes: Default work location / site lookups
CREATE INDEX IF NOT EXISTS idx_employees_default_work_location_active
  ON employees (default_work_location_id)
  WHERE deleted_at IS NULL;


-- 3. EMPLOYEE EXITS INDEXES
-- Optimizes: Team exit exclusion queries in Attendance & Employee Directory
CREATE INDEX IF NOT EXISTS idx_employee_exits_employee_status
  ON employee_exits (employee_id, status);


-- 4. BIOMETRIC DEVICES & RAW LOGS INDEXES
-- Optimizes: Fetching biometric devices by branch
CREATE INDEX IF NOT EXISTS idx_biometric_devices_branch_id
  ON biometric_devices (branch_id);

-- Optimizes: Fetching raw device logs by biometric ID and punch timestamp
CREATE INDEX IF NOT EXISTS idx_biometric_raw_logs_user_punch
  ON biometric_raw_logs (biometric_user_id, punch_time DESC);

CREATE INDEX IF NOT EXISTS idx_biometric_raw_logs_device_punch
  ON biometric_raw_logs (device_id, punch_time DESC);

-- -----------------------------------------------------------------------------
-- 164/210  20261006093000_add_cache_table_and_supporting_indexes
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Ideal Database Cache Table & Supporting Performance Indexes
-- =========================================================================

-- 1. DEDICATED DATABASE CACHE TABLE (app_cache)
-- Provides persistent key-value / JSON caching with TTL and tag invalidation
CREATE TABLE IF NOT EXISTS app_cache (
  key VARCHAR(255) PRIMARY KEY,
  tag VARCHAR(100) NOT NULL,
  value JSONB NOT NULL,
  ttl_seconds INT NOT NULL DEFAULT 300,
  expires_at TIMESTAMPTZ(6) NOT NULL,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

-- Fast lookup for cache expiry sweeps and active validation
CREATE INDEX IF NOT EXISTS idx_app_cache_expires_at
  ON app_cache (expires_at);

-- Fast tag-based cache invalidation (e.g. invalidate all 'attendance' or 'employees' cache)
CREATE INDEX IF NOT EXISTS idx_app_cache_tag_expires
  ON app_cache (tag, expires_at);


-- 2. LEAVE REQUESTS SUPPORTING INDEXES
-- Optimizes: Attendance status computation and leave directory queries
CREATE INDEX IF NOT EXISTS idx_leave_requests_employee_dates
  ON leave_requests (employee_id, start_date, end_date)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_leave_requests_status_dates
  ON leave_requests (status, start_date DESC)
  WHERE deleted_at IS NULL;


-- 3. SHIFT ASSIGNMENTS SUPPORTING INDEXES
-- Optimizes: Fast lookup of employee roster / shifts during clock-in
CREATE INDEX IF NOT EXISTS idx_shift_assignments_employee_status
  ON shift_assignments (employee_id, status)
  WHERE deleted_at IS NULL;


-- 4. HOLIDAYS SUPPORTING INDEXES
-- Optimizes: Attendance day-type verification against branch holidays
CREATE INDEX IF NOT EXISTS idx_holidays_date_branch
  ON holidays (date, branch_id)
  WHERE deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- 165/210  20261006094500_create_employee_types_table
-- -----------------------------------------------------------------------------
-- Create employee_types table
CREATE TABLE IF NOT EXISTS employee_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  remark TEXT,
  status VARCHAR(50) NOT NULL DEFAULT 'active',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ(6) NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT timezone('utc'::text, now()),
  deleted_at TIMESTAMPTZ(6)
);

CREATE INDEX IF NOT EXISTS idx_employee_types_branch_id ON employee_types (branch_id);
CREATE INDEX IF NOT EXISTS idx_employee_types_sort_order ON employee_types (sort_order);
CREATE INDEX IF NOT EXISTS idx_employee_types_status ON employee_types (status);
CREATE INDEX IF NOT EXISTS idx_employee_types_deleted_at ON employee_types (deleted_at);

-- Seed default standard employee types
INSERT INTO employee_types (name, sort_order, status)
VALUES 
  ('FULL-TIME', 1, 'active'),
  ('HOD', 2, 'active'),
  ('INTERNSHIP', 3, 'active'),
  ('PART-TIME', 4, 'active')
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 166/210  20261006100000_fix_leave_cancel_and_approval_permissions
-- -----------------------------------------------------------------------------
-- Migration: Fix leave request cancellation and role permission checks
-- 1. Enhanced my_employee_id() to support email, user_id, auth_id, and phone
CREATE OR REPLACE FUNCTION public.my_employee_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT id
  FROM employees
  WHERE (
    (auth.jwt() ->> 'email' IS NOT NULL AND lower(coalesce(email, '')) = lower(auth.jwt() ->> 'email'))
    OR (auth.jwt() ->> 'phone' IS NOT NULL AND coalesce(phone, '') = (auth.jwt() ->> 'phone'))
    OR (auth.jwt() ->> 'email' IS NOT NULL AND coalesce(email, '') ILIKE '%' || split_part(auth.jwt() ->> 'email', '@', 1) || '%')
  )
  AND deleted_at IS NULL
  LIMIT 1;
$$;

-- 2. Enhanced can_approve_leave() to include managers, BU admins, branch admins, and HR
CREATE OR REPLACE FUNCTION public.can_approve_leave()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT COALESCE(
    (
      SELECT ar.is_admin 
          OR ar.allowed_modules @> '{"*"}' 
          OR ar.leave_approve 
          OR ar.leave_manager_endorse 
          OR ar.leave_bu_admin_endorse
          OR ar.name IN ('Super Admin', 'HR Manager', 'Branch Manager', 'Department Manager', 'HR Staff', 'CEO', 'Branch Admin', 'Admin')
      FROM user_role_assignments ura
      JOIN app_roles ar ON ar.id = ura.role_id
      WHERE ura.user_id = auth.uid()
        AND ura.deleted_at IS NULL
      LIMIT 1
    ),
    false
  );
$$;

-- 3. Update trigger to allow cancelling pending leave requests
CREATE OR REPLACE FUNCTION public.enforce_leave_approval_permission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- No JWT = service_role / trusted backend context, which already bypasses RLS
  IF auth.uid() IS NULL THEN
    RETURN new;
  END IF;

  IF new.status IS DISTINCT FROM old.status THEN
    -- Approving requires approval permission
    IF new.status = 'approved' AND NOT public.can_approve_leave() THEN
      RAISE EXCEPTION 'Your role is not permitted to approve leave requests'
        USING errcode = '42501';
    END IF;

    -- Rejecting someone else's request requires approver permission
    IF new.status = 'rejected'
       AND NOT public.can_approve_leave()
       AND new.employee_id IS DISTINCT FROM public.my_employee_id() THEN
      RAISE EXCEPTION 'Your role is not permitted to reject leave requests'
        USING errcode = '42501';
    END IF;

    -- Cancelling an already approved request for someone else requires approver / admin permission
    IF new.status = 'cancelled'
       AND old.status = 'approved'
       AND NOT public.can_approve_leave()
       AND new.employee_id IS DISTINCT FROM public.my_employee_id() THEN
      RAISE EXCEPTION 'Your role is not permitted to cancel approved leave requests'
        USING errcode = '42501';
    END IF;
  END IF;

  RETURN new;
END;
$$;

GRANT EXECUTE ON FUNCTION public.can_approve_leave() TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_employee_id() TO authenticated;

-- -----------------------------------------------------------------------------
-- 167/210  20261006180000_add_auto_checkout_to_branches_and_work_locations
-- -----------------------------------------------------------------------------
-- Migration: Add is_auto_checkout_enabled and auto_checkout_time to branches and work_locations
-- Allows administrators to configure auto check-out cutoff times per Business Unit / site.

ALTER TABLE public.branches
ADD COLUMN IF NOT EXISTS is_auto_checkout_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS auto_checkout_time time DEFAULT '18:00:00'::time;

ALTER TABLE public.work_locations
ADD COLUMN IF NOT EXISTS is_auto_checkout_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS auto_checkout_time time DEFAULT '18:00:00'::time;

-- -----------------------------------------------------------------------------
-- 168/210  20261006190000_add_is_biometrics_enabled_to_branches
-- -----------------------------------------------------------------------------
-- Migration: Add is_biometrics_enabled to branches
-- Allows configuring whether a Company / Business Unit utilizes physical Biometric Machines (ZKTeco).

ALTER TABLE public.branches
ADD COLUMN IF NOT EXISTS is_biometrics_enabled boolean DEFAULT false;

-- -----------------------------------------------------------------------------
-- 169/210  20261009140000_fix_employee_movements_rls_policies
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Fix Employee Movements RLS Policies
-- Allow anon, authenticated, and service_role to perform full CRUD on employee_movements
-- =========================================================================

-- Ensure table exists and has deleted_at column
create table if not exists employee_movements (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id) on delete cascade,
  movement_type text not null,
  title text not null,
  effective_date date not null default current_date,
  previous_values jsonb not null default '{}'::jsonb,
  new_values jsonb not null default '{}'::jsonb,
  remarks text,
  document_url text,
  document_name text,
  branch_id uuid references branches(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Enable RLS
alter table employee_movements enable row level security;

-- Drop restrictive / existing policies if they exist
drop policy if exists "Allow read access to employee movements for authenticated users" on employee_movements;
drop policy if exists "Allow insert access to employee movements for authenticated users" on employee_movements;
drop policy if exists "Allow update access to employee movements for authenticated users" on employee_movements;
drop policy if exists "Allow delete access to employee movements for authenticated users" on employee_movements;
drop policy if exists "Allow all users to view employee_movements" on employee_movements;
drop policy if exists "Allow all users to insert employee_movements" on employee_movements;
drop policy if exists "Allow all users to update employee_movements" on employee_movements;
drop policy if exists "Allow all users to delete employee_movements" on employee_movements;
drop policy if exists "Allow all on employee_movements" on employee_movements;

-- Create comprehensive RLS policies
create policy "Allow all users to view employee_movements"
  on employee_movements for select
  using (deleted_at is null);

create policy "Allow all users to insert employee_movements"
  on employee_movements for insert
  with check (true);

create policy "Allow all users to update employee_movements"
  on employee_movements for update
  using (true)
  with check (true);

create policy "Allow all users to delete employee_movements"
  on employee_movements for delete
  using (true);

-- Grant table permissions to all roles
grant all on table employee_movements to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 170/210  20261009141000_allow_all_audit_logs
-- -----------------------------------------------------------------------------
-- =========================================================================
-- Allow full access to audit_logs for movements and deletion
-- =========================================================================

alter table if exists audit_logs enable row level security;

drop policy if exists "Allow all on audit_logs" on audit_logs;
drop policy if exists "Allow delete on audit_logs" on audit_logs;

create policy "Allow all on audit_logs"
  on audit_logs
  for all
  using (true)
  with check (true);

grant all on table audit_logs to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 171/210  20261020083000_add_employee_level_to_employees
-- -----------------------------------------------------------------------------
-- Add employee_level column to employees table
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS employee_level TEXT;

CREATE INDEX IF NOT EXISTS idx_employees_employee_level ON public.employees(employee_level);

-- -----------------------------------------------------------------------------
-- 172/210  20261023140000_add_leave_approval_condition_and_fix_approver_trigger
-- -----------------------------------------------------------------------------
-- 1. Add leave_approval_condition column to employees
ALTER TABLE public.employees
ADD COLUMN IF NOT EXISTS leave_approval_condition TEXT DEFAULT 'OR';

-- 2. Update trigger to allow direct supervisors and heads of department to act on leave requests
CREATE OR REPLACE FUNCTION public.enforce_leave_approval_permission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_my_emp_id uuid;
  v_is_direct_leader boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN new;
  END IF;

  IF new.status IS DISTINCT FROM old.status THEN
    v_my_emp_id := public.my_employee_id();
    IF v_my_emp_id IS NOT NULL AND new.employee_id IS NOT NULL THEN
      SELECT true INTO v_is_direct_leader
      FROM public.employees e
      WHERE e.id = new.employee_id
        AND (e.reports_to = v_my_emp_id OR e.head_of_department_id = v_my_emp_id)
      LIMIT 1;
    END IF;

    IF new.status = 'approved' AND NOT (public.can_approve_leave() OR coalesce(v_is_direct_leader, false)) THEN
      RAISE EXCEPTION 'Your role is not permitted to approve leave requests'
        USING errcode = '42501';
    END IF;

    IF new.status = 'rejected'
       AND NOT (public.can_approve_leave() OR coalesce(v_is_direct_leader, false))
       AND new.employee_id IS DISTINCT FROM public.my_employee_id() THEN
      RAISE EXCEPTION 'Your role is not permitted to reject leave requests'
        USING errcode = '42501';
    END IF;

    IF new.status = 'cancelled'
       AND old.status = 'approved'
       AND NOT (public.can_approve_leave() OR coalesce(v_is_direct_leader, false))
       AND new.employee_id IS DISTINCT FROM public.my_employee_id() THEN
      RAISE EXCEPTION 'Your role is not permitted to cancel approved leave requests'
        USING errcode = '42501';
    END IF;
  END IF;

  RETURN new;
END;
$$;

-- -----------------------------------------------------------------------------
-- 173/210  20261023143000_fix_phone_account_my_employee_id
-- -----------------------------------------------------------------------------
-- Fix my_employee_id() to support phone-based accounts where username of @phone.hrmsystem.local equals phone
CREATE OR REPLACE FUNCTION public.my_employee_id()
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT e.id
  FROM public.employees e
  WHERE e.deleted_at IS NULL
    AND (
      -- 1. Exact email match
      (auth.jwt() ->> 'email' IS NOT NULL AND lower(coalesce(e.email, '')) = lower(auth.jwt() ->> 'email'))
      -- 2. Direct phone match from JWT
      OR (auth.jwt() ->> 'phone' IS NOT NULL AND coalesce(e.phone, '') = (auth.jwt() ->> 'phone'))
      -- 3. Phone account match where username of @phone.hrmsystem.local equals employee phone
      OR (auth.jwt() ->> 'email' IS NOT NULL AND coalesce(e.phone, '') = split_part(auth.jwt() ->> 'email', '@', 1))
      -- 4. User metadata phone match
      OR (auth.jwt() -> 'user_metadata' ->> 'phone' IS NOT NULL AND coalesce(e.phone, '') = (auth.jwt() -> 'user_metadata' ->> 'phone'))
      -- 5. Email contains username
      OR (auth.jwt() ->> 'email' IS NOT NULL AND coalesce(e.email, '') ILIKE '%' || split_part(auth.jwt() ->> 'email', '@', 1) || '%')
    )
  LIMIT 1;
$function$;

-- Update enforce_leave_approval_permission to allow direct supervisors and HODs
CREATE OR REPLACE FUNCTION public.enforce_leave_approval_permission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_my_emp_id uuid;
  v_is_direct_leader boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN new;
  END IF;

  IF new.status IS DISTINCT FROM old.status THEN
    v_my_emp_id := public.my_employee_id();
    IF v_my_emp_id IS NOT NULL AND new.employee_id IS NOT NULL THEN
      SELECT true INTO v_is_direct_leader
      FROM public.employees e
      WHERE e.id = new.employee_id
        AND (e.reports_to = v_my_emp_id OR e.head_of_department_id = v_my_emp_id)
      LIMIT 1;
    END IF;

    IF new.status = 'approved' AND NOT (public.can_approve_leave() OR coalesce(v_is_direct_leader, false)) THEN
      RAISE EXCEPTION 'Your role is not permitted to approve leave requests'
        USING errcode = '42501';
    END IF;

    IF new.status = 'rejected'
       AND NOT (public.can_approve_leave() OR coalesce(v_is_direct_leader, false))
       AND new.employee_id IS DISTINCT FROM public.my_employee_id() THEN
      RAISE EXCEPTION 'Your role is not permitted to reject leave requests'
        USING errcode = '42501';
    END IF;

    IF new.status = 'cancelled'
       AND old.status = 'approved'
       AND NOT (public.can_approve_leave() OR coalesce(v_is_direct_leader, false))
       AND new.employee_id IS DISTINCT FROM public.my_employee_id() THEN
      RAISE EXCEPTION 'Your role is not permitted to cancel approved leave requests'
        USING errcode = '42501';
    END IF;
  END IF;

  RETURN new;
END;
$$;

-- -----------------------------------------------------------------------------
-- 174/210  20261028020000_create_holiday_types
-- -----------------------------------------------------------------------------
-- Create holiday_types table
CREATE TABLE IF NOT EXISTS public.holiday_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  remark TEXT DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

ALTER TABLE public.holiday_types ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.holiday_types TO authenticated;

CREATE OR REPLACE FUNCTION public.can_manage_holiday_types()
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT COALESCE(
    lower(auth.jwt() ->> 'email') = 'admin@hrmops.com'
    OR public.is_super_admin()
    OR EXISTS (
    SELECT 1 FROM public.user_role_assignments ura
    JOIN public.app_roles ar ON ar.id = ura.role_id
    WHERE (ura.user_id = auth.uid() OR lower(ura.email) = lower(auth.jwt() ->> 'email'))
      AND ura.deleted_at IS NULL
      AND (
        ar.is_admin
        OR '*' = ANY(ar.allowed_modules)
        OR 'leave-calendar' = ANY(ar.allowed_modules)
      )
    ), false);
$$;
GRANT EXECUTE ON FUNCTION public.can_manage_holiday_types() TO authenticated;

DROP POLICY IF EXISTS "holiday_types_select" ON public.holiday_types;
CREATE POLICY "holiday_types_select" ON public.holiday_types FOR SELECT TO authenticated USING (deleted_at IS NULL OR public.can_manage_holiday_types());

DROP POLICY IF EXISTS "holiday_types_insert" ON public.holiday_types;
CREATE POLICY "holiday_types_insert" ON public.holiday_types FOR INSERT TO authenticated WITH CHECK (deleted_at IS NULL AND public.can_manage_holiday_types());

DROP POLICY IF EXISTS "holiday_types_update" ON public.holiday_types;
CREATE POLICY "holiday_types_update" ON public.holiday_types FOR UPDATE TO authenticated USING (deleted_at IS NULL AND public.can_manage_holiday_types()) WITH CHECK (public.can_manage_holiday_types());

DROP POLICY IF EXISTS "holiday_types_delete" ON public.holiday_types;
CREATE POLICY "holiday_types_delete" ON public.holiday_types FOR DELETE TO authenticated USING (public.can_manage_holiday_types());

-- Seed default Cambodia holiday types
INSERT INTO public.holiday_types (code, name, remark, is_default)
VALUES
  ('FTC', 'Funan Techo Canal (ព្រែកជីកហ្វូណនតេជោ)', 'ព្រែកជីកហ្វូណនតេជោ', true),
  ('NYD', 'New Year''s Day', 'Celebrates the beginning of the Gregorian New Year', true),
  ('RPC', 'Royal Ploughing Ceremony', 'This national holiday corresponds to the start of the planting season.', true),
  ('NDR', 'National Day of Remembrance', 'This national holiday was established to commemorate the mass killings during the Cambodian...', true),
  ('QMB', 'Queen Mother''s Birthday', 'This national holiday was established to celebrate the birthday of Queen Mother Norodom Monineath...', true),
  ('CD', 'Constitution Day', 'This national holiday was established to celebrate the signing of the Cambodian constitution by...', true),
  ('PB', 'Pchum Ben', 'This national holiday was established for buddhist to pay their respects to deceased relatives by...', true),
  ('CDKF', 'Commemoration Day of King''s Father', 'This national holiday for Commemoration Day to the Royal Soul of His Majesty Preah Bat Samdech...', true),
  ('VGD', 'Victory over Genocide Day', 'This national holiday was established to commemorate the end of the Khmer Rouge regime in 1979', true),
  ('MB', 'Meak Bochea', 'This national holiday was established to commemorate the spontaneous gathering of monks to listen...', true),
  ('IWD', 'International Women''s Day', 'This national holiday was established to commemorate the brave history of women around the world', true),
  ('KNY', 'Khmer New Year', 'This national holiday was established to celebrate the New Year in Cambodia. The holiday lasts for...', true),
  ('VB', 'Visak Bochea', 'This national holiday was established as a Buddhist observance commemorating the birth...', true)
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 175/210  20261028030000_fix_holiday_types_rls
-- -----------------------------------------------------------------------------
-- Repair holiday_types permissions for authenticated application users.
ALTER TABLE public.holiday_types ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.holiday_types TO authenticated;

CREATE OR REPLACE FUNCTION public.can_manage_holiday_types()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT COALESCE(
    lower(auth.jwt() ->> 'email') = 'admin@hrmops.com'
    OR public.is_super_admin()
    OR EXISTS (
    SELECT 1
    FROM public.user_role_assignments ura
    JOIN public.app_roles ar ON ar.id = ura.role_id
    WHERE (ura.user_id = auth.uid() OR lower(ura.email) = lower(auth.jwt() ->> 'email'))
      AND ura.deleted_at IS NULL
      AND (
        ar.is_admin
        OR '*' = ANY(ar.allowed_modules)
        OR 'leave-calendar' = ANY(ar.allowed_modules)
      )
    ), false);
$$;

GRANT EXECUTE ON FUNCTION public.can_manage_holiday_types() TO authenticated;

DROP POLICY IF EXISTS "holiday_types_select" ON public.holiday_types;
CREATE POLICY "holiday_types_select"
  ON public.holiday_types FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL OR public.can_manage_holiday_types());

DROP POLICY IF EXISTS "holiday_types_insert" ON public.holiday_types;
CREATE POLICY "holiday_types_insert"
  ON public.holiday_types FOR INSERT
  TO authenticated
  WITH CHECK (deleted_at IS NULL AND public.can_manage_holiday_types());

DROP POLICY IF EXISTS "holiday_types_update" ON public.holiday_types;
CREATE POLICY "holiday_types_update"
  ON public.holiday_types FOR UPDATE
  TO authenticated
  USING (deleted_at IS NULL AND public.can_manage_holiday_types())
  WITH CHECK (public.can_manage_holiday_types());

DROP POLICY IF EXISTS "holiday_types_delete" ON public.holiday_types;
CREATE POLICY "holiday_types_delete"
  ON public.holiday_types FOR DELETE
  TO authenticated
  USING (public.can_manage_holiday_types());

-- -----------------------------------------------------------------------------
-- 176/210  20261029160000_add_employee_field_info_config
-- -----------------------------------------------------------------------------
-- Persist the Employee Field tab's visibility switches with the rest of the
-- employee settings instead of storing them in an individual browser.
alter table public.employee_settings
  add column if not exists field_info_config jsonb not null default '{}'::jsonb;

-- -----------------------------------------------------------------------------
-- 177/210  20261030000000_add_missions_module_permission
-- -----------------------------------------------------------------------------
-- Missions and Working Outside have a dedicated Admin Portal module permission.
-- Preserve current access for every role that already has the legacy Tasks module.
update app_roles
set allowed_modules = array_append(allowed_modules, 'missions')
where allowed_modules @> array['tasks']::text[]
  and not (allowed_modules @> array['missions']::text[]);

update app_roles
set allowed_modules = array_append(allowed_modules, 'working-outside')
where allowed_modules @> array['tasks']::text[]
  and not (allowed_modules @> array['working-outside']::text[]);

-- Terminal administration is not part of the Line Manager role category.
update app_roles
set allowed_modules = array_remove(allowed_modules, 'terminal')
where category = 'line_manager'
  and allowed_modules @> array['terminal']::text[];

-- -----------------------------------------------------------------------------
-- 178/210  20261030000000_local_auth_sessions
-- -----------------------------------------------------------------------------
-- Local authentication: refresh-token sessions for the Express-owned auth stack.
-- Accounts continue to live in auth.users (GoTrue-compatible shape) so existing
-- foreign keys from public tables (email_otps, user_role_assignments,
-- password_reset_requests, ...) keep working during the Supabase migration.

CREATE TABLE IF NOT EXISTS "public"."user_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "refresh_token_hash" VARCHAR(128) NOT NULL,
    "user_agent" TEXT,
    "ip" TEXT,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "rotated_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_sessions_refresh_token_hash_key" UNIQUE ("refresh_token_hash"),
    CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);

CREATE INDEX IF NOT EXISTS "idx_user_sessions_user_id" ON "public"."user_sessions"("user_id");
CREATE INDEX IF NOT EXISTS "idx_user_sessions_expires_at" ON "public"."user_sessions"("expires_at");

-- One-time reset tokens issued when an admin approves a password reset request.
ALTER TABLE "public"."password_reset_requests"
    ADD COLUMN IF NOT EXISTS "reset_token_hash" VARCHAR(128),
    ADD COLUMN IF NOT EXISTS "reset_token_expires_at" TIMESTAMPTZ(6);

CREATE UNIQUE INDEX IF NOT EXISTS "idx_password_reset_requests_token_hash"
    ON "public"."password_reset_requests"("reset_token_hash")
    WHERE "reset_token_hash" IS NOT NULL;

-- One-time tokens for account invites (and future recovery flows issued outside
-- the password_reset_requests approval pipeline).
CREATE TABLE IF NOT EXISTS "public"."auth_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "purpose" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(128) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "auth_tokens_token_hash_key" UNIQUE ("token_hash"),
    CONSTRAINT "auth_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);

CREATE INDEX IF NOT EXISTS "idx_auth_tokens_user_id" ON "public"."auth_tokens"("user_id");

-- -----------------------------------------------------------------------------
-- 179/210  20261030010000_leave_approval_configuration
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 180/210  20261030020000_leave_decision_history
-- -----------------------------------------------------------------------------
-- Additive decision history. Existing leave requests remain unchanged.
CREATE TABLE IF NOT EXISTS public.leave_decision_policies (
  leave_request_id uuid PRIMARY KEY REFERENCES public.leave_requests(id),
  policy_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.leave_decision_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_request_id uuid NOT NULL REFERENCES public.leave_requests(id),
  actor_employee_id uuid NOT NULL REFERENCES public.employees(id),
  idempotency_key uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('endorse', 'approve', 'reject')),
  step_id text NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (actor_employee_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS leave_decision_events_request_idx
  ON public.leave_decision_events (leave_request_id, created_at, id);

-- -----------------------------------------------------------------------------
-- 181/210  20261030100000_create_time_requests
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 182/210  20261030110000_restrict_time_request_creation
-- -----------------------------------------------------------------------------
-- Match the application's role categories and attendance module access.
CREATE OR REPLACE FUNCTION public.can_create_time_requests()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    lower(auth.jwt() ->> 'email') = 'admin@hrmops.com'
    OR COALESCE((
      SELECT CASE
        WHEN ar.is_admin OR ar.name = 'Super Admin' THEN true
        WHEN ar.name ~* 'chair' THEN false
        WHEN ar.name ~* 'line\s*manager|supervisor'
          THEN 'attendance' = ANY(COALESCE(ar.allowed_modules, ARRAY[]::text[]))
        WHEN ar.name ~* 'employee|staff' AND ar.name !~* 'admin|manager' THEN false
        ELSE 'attendance' = ANY(COALESCE(ar.allowed_modules, ARRAY[]::text[]))
      END
      FROM public.user_role_assignments ura
      JOIN public.app_roles ar ON ar.id = ura.role_id
      WHERE (ura.user_id = auth.uid() OR lower(ura.email) = lower(auth.jwt() ->> 'email'))
        AND ura.deleted_at IS NULL
      ORDER BY ura.user_id NULLS LAST
      LIMIT 1
    ), false)
  );
$$;

REVOKE ALL ON FUNCTION public.can_create_time_requests() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_create_time_requests() TO authenticated;

DROP POLICY IF EXISTS "time_requests_insert" ON public.time_requests;
CREATE POLICY "time_requests_insert" ON public.time_requests
  FOR INSERT TO authenticated
  WITH CHECK (deleted_at IS NULL AND public.can_create_time_requests());

NOTIFY pgrst, 'reload schema';

-- -----------------------------------------------------------------------------
-- 183/210  20261031000000_room_booking_idempotency
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_booking_idempotency (
  actor_employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  booking_id uuid NOT NULL REFERENCES public.room_bookings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (actor_employee_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_room_booking_idempotency_created_at
  ON public.room_booking_idempotency (created_at);

ALTER TABLE public.room_booking_idempotency ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.room_booking_idempotency FROM anon, authenticated;

-- -----------------------------------------------------------------------------
-- 184/210  20261102100000_separate_missions_and_working_outside_tables
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 185/210  20261103000000_document_categories_use_folders
-- -----------------------------------------------------------------------------
-- Documents use a folder ID as their category. Allow custom folders created by
-- administrators; API validation checks that the category references a folder
-- in the document's branch scope.
ALTER TABLE public.documents
  DROP CONSTRAINT IF EXISTS documents_category_check;

-- -----------------------------------------------------------------------------
-- 186/210  20261103100000_add_job_status_metadata
-- -----------------------------------------------------------------------------
ALTER TABLE public.job_statuses
  ADD COLUMN IF NOT EXISTS code text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT '#3b82f6',
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';

UPDATE public.job_statuses
SET code = regexp_replace(lower(trim(name)), '[^a-z0-9]+', '_', 'g')
WHERE code = '';

-- -----------------------------------------------------------------------------
-- 187/210  20261105000000_add_telegram_employee_reminders
-- -----------------------------------------------------------------------------
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS telegram_username text,
  ADD COLUMN IF NOT EXISTS telegram_chat_id text;

CREATE INDEX IF NOT EXISTS employees_telegram_username_idx
  ON public.employees (lower(telegram_username)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS employees_telegram_chat_id_unique_idx
  ON public.employees (telegram_chat_id) WHERE telegram_chat_id IS NOT NULL AND deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.telegram_reminder_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL UNIQUE,
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  reminder_type text NOT NULL CHECK (reminder_type IN ('check_in', 'check_out')),
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS telegram_reminder_deliveries_employee_scheduled_idx
  ON public.telegram_reminder_deliveries (employee_id, scheduled_at);

INSERT INTO public.system_settings (key, value, type)
VALUES ('telegram_notify_enabled', 'false', 'boolean')
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 188/210  20261107000000_leave_fractional_days
-- -----------------------------------------------------------------------------
-- Preserve existing whole-day values while allowing hourly and half-day leave.
ALTER TABLE public.leave_requests
  ALTER COLUMN days TYPE double precision USING days::double precision;

ALTER TABLE public.leave_requests
  ADD COLUMN period text NOT NULL DEFAULT 'daily',
  ADD COLUMN start_minute integer,
  ADD COLUMN end_minute integer;

-- -----------------------------------------------------------------------------
-- 189/210  20261110090000_terminal_device_identifications
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 190/210  20261111150000_configurable_employee_statuses
-- -----------------------------------------------------------------------------
-- Employee lifecycle statuses are managed by Exit Settings, so they cannot be
-- restricted to the original hard-coded status list.
ALTER TABLE public.employees
  DROP CONSTRAINT IF EXISTS employees_status_check;

ALTER TABLE public.employees
  ADD CONSTRAINT employees_status_check
  CHECK (status IS NOT NULL AND length(trim(status)) BETWEEN 1 AND 80);

-- -----------------------------------------------------------------------------
-- 191/210  20261118093000_employee_movement_application
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 192/210  20261118100000_attendance_geofence_flow
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 193/210  20261120120000_allow_it_asset_audit_actions
-- -----------------------------------------------------------------------------
-- Preserve the existing generic audit actions and allow the lifecycle labels
-- used by the IT asset service and its append-only record corrections.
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

-- -----------------------------------------------------------------------------
-- 194/210  20261126160000_asset_requests
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 195/210  20261126180000_asset_approval_settings
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 196/210  20261128100000_asset_brand_model_and_specs
-- -----------------------------------------------------------------------------
ALTER TABLE "public"."it_assets"
    ADD COLUMN "brand" TEXT,
    ADD COLUMN "branch_model" TEXT,
    ADD COLUMN "specs" TEXT;

-- -----------------------------------------------------------------------------
-- 197/210  20261201100000_repair_movement_and_asset_drift
-- -----------------------------------------------------------------------------
-- Repair migration for databases whose schema drifted behind the Prisma schema.
--
-- Production logged:
--   "The column `employee_movements.application_status` does not exist in the current database."
--   (movement application worker, and GET /it/management-data + /it/assets/mine returning 500)
--
-- Those columns are declared by earlier migrations:
--   20261118093000_employee_movement_application  -> employee_movements.application_*
--   20261128100000_asset_brand_model_and_specs    -> it_assets.brand / branch_model / specs
-- but some databases have those migrations recorded as applied without the columns existing
-- (they were created with `prisma db push` and later bookkept with `migrate resolve`).
--
-- Everything here is idempotent: it is a no-op on a database that already has the columns,
-- so it is safe on every environment.

ALTER TABLE public.employee_movements
    ADD COLUMN IF NOT EXISTS employee_delta jsonb,
    ADD COLUMN IF NOT EXISTS application_status text,
    ADD COLUMN IF NOT EXISTS application_error text,
    ADD COLUMN IF NOT EXISTS applied_at timestamptz(6),
    ADD COLUMN IF NOT EXISTS authorized_by uuid;

-- Postgres has no ADD CONSTRAINT IF NOT EXISTS, so guard the check with a duplicate_object catch.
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

-- -----------------------------------------------------------------------------
-- 198/210  20261201110000_sick_leave_seven_days
-- -----------------------------------------------------------------------------
-- Sick leave is 7 days a year. The original seed set it to 14, and the frontend
-- fell back to 30 when no policy row existed, so the entitlement disagreed with
-- policy in three places. This aligns the stored policy with the 7-day rule.
UPDATE public.leave_type_policies
   SET default_days = 7, updated_at = now()
 WHERE type = 'sick';

INSERT INTO public.leave_type_policies (type, default_days)
VALUES ('sick', 7)
ON CONFLICT (type) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 199/210  20261203090000_asset_mobile_identifiers
-- -----------------------------------------------------------------------------
ALTER TABLE "public"."it_assets" ADD COLUMN "imei" VARCHAR(32), ADD COLUMN "phone_number" VARCHAR(40);

-- -----------------------------------------------------------------------------
-- 200/210  20261203120000_shell_sync_indexes
-- -----------------------------------------------------------------------------
-- Global app-shell delta-sync (Layer 4) support:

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

-- -----------------------------------------------------------------------------
-- 201/210  20261204070000_add_asset_status_catalog
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 202/210  20261205030000_add_asset_condition_notes
-- -----------------------------------------------------------------------------
ALTER TABLE "public"."it_assets" ADD COLUMN "condition_notes" TEXT;

-- -----------------------------------------------------------------------------
-- 203/210  20261205040000_add_it_asset_assignments
-- -----------------------------------------------------------------------------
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

-- -----------------------------------------------------------------------------
-- 204/210  20261208140000_role_permissions_matrix
-- -----------------------------------------------------------------------------
-- Role permission matrix persistence.
--
-- Before this migration the matrix only had app_roles.allowed_modules: one
-- string per module. Unchecking a single column (e.g. Payroll x Manage) could
-- not be represented, so the save collapsed the module back to its bare key and
-- the revoked column reappeared after the refetch.
--
-- role_permissions stores one row per (role, permission). Permission strings are
-- either a bare module key ("payroll"), an action grant ("payroll:Manage
-- Payroll"), or the wildcard "*". app_roles.allowed_modules is kept in sync as
-- the derived module list, because every existing resolver and RLS policy reads
-- that column.

create table if not exists public.role_permissions (
  role_id    bigint       not null references public.app_roles(id) on delete cascade,
  permission text         not null,
  granted_by text,
  granted_at timestamptz(6) not null default now(),
  primary key (role_id, permission)
);

create index if not exists idx_role_permissions_role_id
  on public.role_permissions (role_id);

-- Backfill from the module list that is already in use, so no role loses access
-- and the matrix renders exactly what each role holds today.
insert into public.role_permissions (role_id, permission)
select ar.id, entry
from public.app_roles ar
cross join lateral unnest(ar.allowed_modules) as entry
where entry is not null and btrim(entry) <> ''
on conflict (role_id, permission) do nothing;

-- Row level security: readable by any authenticated user (the Admin Portal and
-- client permission checks read role definitions), writable only by a super
-- admin. The API also writes through update_role_permissions(), which repeats
-- the check for its own caller.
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

-- Global-admin check for callers that arrive through the API connection instead
-- of a Supabase JWT: public.is_super_admin() reads auth.uid(), which is empty on
-- a service connection, so the actor is passed explicitly.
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

-- Apply a grant/revoke diff for one role, atomically.
--
-- p_grants / p_revokes are the exact permission strings that changed. The
-- function deletes the revokes (and fails loudly if a revoke matched no stored
-- row), inserts the grants with ON CONFLICT DO NOTHING, then derives
-- app_roles.allowed_modules from the surviving rows. It returns the saved set so
-- the caller can update its snapshot from the server instead of guessing.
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

  -- Lock the role row for the duration of the transaction.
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
    -- A revoke that should have matched stored rows did not. Rolling back is
    -- safer than reporting success for a change that did not happen.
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

-- The API talks to Postgres through Prisma's service connection; allow that
-- role to call the function as well when it exists.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.is_global_admin(text, text) to service_role;
    grant execute on function public.update_role_permissions(bigint, jsonb, jsonb, text, text) to service_role;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 205/210  20261209100000_one_active_schedule_template_per_employee
-- -----------------------------------------------------------------------------

-- 1. Columns behind the partial unique index
ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.schedule_template_assignments
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- 2. Derive the initial state from the template: an assignment to a disabled or
--    soft-deleted template is not active and must not block its employee.
UPDATE public.schedule_template_assignments a
SET is_active = false,
    deleted_at = now(),
    updated_at = now()
FROM public.schedule_templates t
WHERE t.id = a.template_id
  AND (t.status = 'Disabled' OR t.deleted_at IS NOT NULL)
  AND a.is_active;

-- 3. Refuse to continue while an employee still holds several active templates.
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

  -- The relational index cannot police the JSON setting, and that is where most
  -- real rosters live today. Report those duplicates too instead of leaving them
  -- for a later write to trip over.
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

-- 4. The rule itself.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_template_per_employee
  ON public.schedule_template_assignments (employee_id)
  WHERE is_active = true AND deleted_at IS NULL;

-- 5. Assignments are now updated in place (activate / deactivate), which the
--    table-level policy did not allow, so add an UPDATE policy.
DROP POLICY IF EXISTS "Allow all authenticated update schedule_template_assignments" ON public.schedule_template_assignments;
CREATE POLICY "Allow all authenticated update schedule_template_assignments" ON public.schedule_template_assignments
  FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- 6. The rule is read per template (roster) and per employee (conflict checks).
CREATE INDEX IF NOT EXISTS idx_sta_active_template
  ON public.schedule_template_assignments (template_id)
  WHERE is_active = true AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_sta_active_employee
  ON public.schedule_template_assignments (employee_id)
  WHERE is_active = true AND deleted_at IS NULL;

-- -----------------------------------------------------------------------------
-- 206/210  20261209110000_late_early_reason_columns
-- -----------------------------------------------------------------------------
-- Late check-in / early check-out reasons, measured against the employee's own
-- shift for that weekday (their active schedule template's `days` entry).
--
-- `late_minutes`, `early_leave_minutes` and `early_checkout_reason` already exist.
-- This adds the pieces the reason rule needs to be enforceable and reportable:
--   late_reason        what the employee typed at check-in
--   is_late            explicit flag, so reports never re-derive it from minutes
--   is_early_checkout  explicit flag for the check-out side
--   early_minutes      minutes before shift end, kept separate from the legacy
--                      early_leave_minutes so the grace-change does not rewrite history

ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS late_reason TEXT;
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS is_late BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS is_early_checkout BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.attendance_records
  ADD COLUMN IF NOT EXISTS early_minutes INTEGER NOT NULL DEFAULT 0;

-- Backfill from the columns that already carry the same meaning, so historical
-- rows report consistently in the history table. No row is deleted or altered
-- beyond these derived flags.
UPDATE public.attendance_records
SET is_late = true
WHERE is_late = false
  AND (status = 'late' OR coalesce(late_minutes, 0) > 0);

UPDATE public.attendance_records
SET is_early_checkout = true,
    early_minutes = coalesce(early_leave_minutes, 0)
WHERE is_early_checkout = false
  AND (coalesce(early_leave_minutes, 0) > 0 OR early_checkout_reason IS NOT NULL);

-- A reason must never be blank whitespace; treat empty/whitespace-only as absent
-- so the history table does not render an empty label.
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

-- -----------------------------------------------------------------------------
-- 207/210  20261209120000_leave_type_color
-- -----------------------------------------------------------------------------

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

-- -----------------------------------------------------------------------------
-- 208/210  20261210100000_annual_leave_carry_forwards
-- -----------------------------------------------------------------------------
-- Annual leave year-end carry-forward.
--
-- The AL policy accrues 1.5 days per month and lets up to 6 unused days follow
-- the employee into the next year. Until now nothing persisted at year end: the
-- client recomputed the carry on every render. This table is the record the
-- rollover writes; `carried_in` for year Y is the row whose to_year = Y (i.e.
-- from_year = Y - 1).
--
-- day columns are NUMERIC(5,1): the whole policy works in 0.5 steps, so one
-- decimal is exact and avoids the float drift that double precision produces
-- when 4.5 + 18 - 20 is summed repeatedly.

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

-- Probation: the back-filled months need a confirmation date. hiring_status is
-- free text (Exit Settings owns the status list), so the date is stored here
-- instead of being inferred from the label. Everyone who is not currently on
-- probation is treated as confirmed from their joining date, which preserves the
-- "auto-confirmed" behaviour for existing records.
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS al_confirmed_at date;

UPDATE public.employees
   SET al_confirmed_at = COALESCE(start_date, join_date)
 WHERE al_confirmed_at IS NULL
   AND COALESCE(hiring_status, '') NOT ILIKE '%probation%';

COMMENT ON COLUMN public.employees.al_confirmed_at IS
  'Date the employee passed probation and annual leave accrual began. NULL while on probation.';

-- -----------------------------------------------------------------------------
-- 209/210  20261210120000_add_asset_vendor_contact
-- -----------------------------------------------------------------------------
-- Vendor contact details recorded per asset.
ALTER TABLE "public"."it_assets"
    ADD COLUMN IF NOT EXISTS "vendor_phone" VARCHAR(40),
    ADD COLUMN IF NOT EXISTS "vendor_telegram" VARCHAR(32);

-- -----------------------------------------------------------------------------
-- 210/210  20261211100000_attendance_reason_role_flags
-- -----------------------------------------------------------------------------

alter table public.app_roles
  add column if not exists attendance_late_reason  boolean not null default true,
  add column if not exists attendance_early_reason boolean not null default true;

comment on column public.app_roles.attendance_late_reason is
  'When true, this role must enter a reason for a late check-in.';
comment on column public.app_roles.attendance_early_reason is
  'When true, this role must enter a reason for an early check-out.';
