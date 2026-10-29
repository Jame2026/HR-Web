-- Persist the Employee Field tab's visibility switches with the rest of the
-- employee settings instead of storing them in an individual browser.
alter table public.employee_settings
  add column if not exists field_info_config jsonb not null default '{}'::jsonb;
