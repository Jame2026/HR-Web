-- New installation only, after the install. Edit the three values, then run the whole block.
-- Same rule as `npm run create:first-admin`: it refuses if any account already exists.
create extension if not exists pgcrypto with schema public;

do $$
declare
  admin_email    text := 'you@example.com';
  admin_password text := 'CHANGE_ME';
  admin_name     text := 'Owner';
  admin_id       uuid := gen_random_uuid();
  admin_role     bigint;
begin
  if exists (select 1 from auth.users) then
    raise exception 'This database already has accounts. Nothing was changed.';
  end if;
  if length(admin_password) < 12 or length(admin_password) > 72 then
    raise exception 'Choose a password of 12 to 72 characters.';
  end if;

  select id into admin_role from public.app_roles where is_admin and branch_id is null order by id limit 1;
  if admin_role is null then
    insert into public.app_roles (name, category, is_admin, allowed_modules)
    values ('Super Admin', 'super_admin', true, array['*']) returning id into admin_role;
  end if;

  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data,
                          is_sso_user, is_anonymous, created_at, updated_at)
  values (admin_id, 'authenticated', 'authenticated', lower(admin_email),
          public.crypt(admin_password, public.gen_salt('bf', 10)), now(),
          jsonb_build_object('display_name', admin_name), false, false, now(), now());

  insert into public.user_role_assignments (user_id, email, display_name, role_id)
  values (admin_id, lower(admin_email), admin_name, admin_role);
end $$;
