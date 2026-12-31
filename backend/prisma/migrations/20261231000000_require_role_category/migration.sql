-- Every role must have one of the five categories the API and role screen use.

-- Same normalisation as isEmployeeCategoryRole(), so stored variants keep their meaning.
update public.app_roles
set category = regexp_replace(
  lower(regexp_replace(category, '^[[:space:]]+|[[:space:]]+$', '', 'g')), '[[:space:]-]+', '_', 'g')
where category is not null;

-- Fill empty or unknown categories with what the code already infers, so no access changes.
update public.app_roles
set category = case
    when name = 'Super Admin' or (is_admin and branch_id is null) then 'super_admin'
    when not is_admin and name ~* '(employee|staff)' and name !~* '(admin|manager)' then 'employee'
    else 'admin'
  end
where category is null
   or category not in ('super_admin', 'admin', 'chairperson', 'line_manager', 'employee');

-- A role created without a category gets the most restricted one.
alter table public.app_roles alter column category set default 'employee';
alter table public.app_roles alter column category set not null;

alter table public.app_roles drop constraint if exists app_roles_category_check;
alter table public.app_roles add constraint app_roles_category_check
  check (category in ('super_admin', 'admin', 'chairperson', 'line_manager', 'employee'));
