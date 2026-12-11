
alter table public.app_roles
  add column if not exists attendance_late_reason  boolean not null default true,
  add column if not exists attendance_early_reason boolean not null default true;

comment on column public.app_roles.attendance_late_reason is
  'When true, this role must enter a reason for a late check-in.';
comment on column public.app_roles.attendance_early_reason is
  'When true, this role must enter a reason for an early check-out.';
