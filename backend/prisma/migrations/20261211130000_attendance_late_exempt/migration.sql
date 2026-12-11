
alter table public.employees
  add column if not exists attendance_late_exempt boolean not null default false;

comment on column public.employees.attendance_late_exempt is
  'When true, this employee keeps their own shift and template schedule, but a late check-in is never flagged and never asks for a reason. The recorded clock_in is always the real check-in time.';
