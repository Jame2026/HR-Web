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
