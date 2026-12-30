--
-- PostgreSQL database dump
--

\restrict Oe2ynTaQBFHl5nGg5ZlDb1ruYxCkBrAz4XkdZzh8hdPaYDcFheJ1rV3OVfGpoCN

-- Dumped from database version 17.11 (Debian 17.11-1.pgdg13+2)
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: auth; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA auth;


--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: aal_level; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.aal_level AS ENUM (
    'aal1',
    'aal2',
    'aal3'
);


--
-- Name: code_challenge_method; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.code_challenge_method AS ENUM (
    's256',
    'plain'
);


--
-- Name: factor_status; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.factor_status AS ENUM (
    'unverified',
    'verified'
);


--
-- Name: factor_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.factor_type AS ENUM (
    'totp',
    'webauthn',
    'phone',
    'recovery_code'
);


--
-- Name: oauth_authorization_status; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.oauth_authorization_status AS ENUM (
    'pending',
    'approved',
    'denied',
    'expired'
);


--
-- Name: oauth_client_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.oauth_client_type AS ENUM (
    'public',
    'confidential'
);


--
-- Name: oauth_registration_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.oauth_registration_type AS ENUM (
    'dynamic',
    'manual'
);


--
-- Name: oauth_response_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.oauth_response_type AS ENUM (
    'code'
);


--
-- Name: one_time_token_type; Type: TYPE; Schema: auth; Owner: -
--

CREATE TYPE auth.one_time_token_type AS ENUM (
    'confirmation_token',
    'reauthentication_token',
    'recovery_token',
    'email_change_token_new',
    'email_change_token_current',
    'phone_change_token'
);


--
-- Name: email(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.email() RETURNS text
    LANGUAGE sql STABLE
    AS $$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.email', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email')
  )::text
$$;


--
-- Name: FUNCTION email(); Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON FUNCTION auth.email() IS 'Deprecated. Use auth.jwt() -> ''email'' instead.';


--
-- Name: jwt(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.jwt() RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
  select 
    coalesce(
        nullif(current_setting('request.jwt.claim', true), ''),
        nullif(current_setting('request.jwt.claims', true), '')
    )::jsonb
$$;


--
-- Name: role(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.role() RETURNS text
    LANGUAGE sql STABLE
    AS $$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )::text
$$;


--
-- Name: FUNCTION role(); Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON FUNCTION auth.role() IS 'Deprecated. Use auth.jwt() -> ''role'' instead.';


--
-- Name: uid(); Type: FUNCTION; Schema: auth; Owner: -
--

CREATE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE
    AS $$
  select 
  coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;


--
-- Name: FUNCTION uid(); Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON FUNCTION auth.uid() IS 'Deprecated. Use auth.jwt() -> ''sub'' instead.';


--
-- Name: can_approve_leave(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_approve_leave() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: can_create_time_requests(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_create_time_requests() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: can_manage_holiday_types(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_manage_holiday_types() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: check_rate_limit(text, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_rate_limit(p_key text, p_max_requests integer, p_window_seconds integer) RETURNS TABLE(allowed boolean, current_count integer, retry_after_seconds integer)
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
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


--
-- Name: cleanup_expired_otps(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_expired_otps() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    AS $$
  delete from public.email_otps
  where expires_at < now() - interval '1 hour';
$$;


--
-- Name: cleanup_stale_rate_limits(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_stale_rate_limits() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    AS $$
  delete from public.rate_limits
  where created_at < now() - interval '24 hours';
$$;


--
-- Name: create_announcement_notifications(uuid, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_announcement_notifications(p_announcement_id uuid, p_title text, p_message text, p_type text DEFAULT 'info'::text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: delete_announcement_notifications(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_announcement_notifications() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  delete from notifications
  where source = 'announcements'
    and entity_id = old.id;

  return old;
end;
$$;


--
-- Name: delete_my_webauthn_credential(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_my_webauthn_credential(cred_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  delete from webauthn_credentials
  where id = cred_id
    and employee_id in (select id from employees where email = auth.jwt() ->> 'email');
end;
$$;


--
-- Name: enforce_leave_approval_permission(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enforce_leave_approval_permission() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: generate_candidate_code(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_candidate_code() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- Name: generate_hiring_requisition_id(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_hiring_requisition_id() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- Name: get_my_branch_id(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_my_branch_id() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: get_user_account_status(text[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_user_account_status(emails text[]) RETURNS TABLE(email text, invited boolean, has_account boolean)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: handle_branch_soft_delete_cascade(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_branch_soft_delete_cascade() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: is_branch_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_branch_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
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


--
-- Name: is_global_admin(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_global_admin(p_user_id text, p_email text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: is_leave_hr_reviewer(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_leave_hr_reviewer() RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  v_my_emp_id uuid;
  v_setting text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  v_my_emp_id := public.my_employee_id();

  SELECT value INTO v_setting
  FROM public.system_settings
  WHERE key = 'leave_hr_reviewer_ids'
  LIMIT 1;

  IF v_setting IS NULL OR TRIM(v_setting) = '' THEN
    RETURN false;
  END IF;

  -- Check if my_emp_id or auth.uid() is inside setting value
  IF v_my_emp_id IS NOT NULL AND v_setting ILIKE ('%' || v_my_emp_id::text || '%') THEN
    RETURN true;
  END IF;

  IF auth.uid() IS NOT NULL AND v_setting ILIKE ('%' || auth.uid()::text || '%') THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;


--
-- Name: is_super_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_super_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: link_my_role_assignment(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.link_my_role_assignment() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update user_role_assignments
  set user_id = auth.uid(), updated_at = now()
  where lower(email) = lower(auth.jwt() ->> 'email')
    and user_id is null;
end;
$$;


--
-- Name: my_employee_id(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_employee_id() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
$$;


--
-- Name: normalize_phone(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.normalize_phone(raw_phone text) RETURNS text
    LANGUAGE sql IMMUTABLE
    AS $$
  SELECT CASE
    WHEN raw_phone IS NULL THEN NULL
    WHEN length(regexp_replace(raw_phone, '\D', '', 'g')) < 6 THEN NULL
    WHEN regexp_replace(raw_phone, '\D', '', 'g') LIKE '855%' AND length(regexp_replace(raw_phone, '\D', '', 'g')) >= 11
      THEN '0' || substring(regexp_replace(raw_phone, '\D', '', 'g') FROM 4)
    ELSE regexp_replace(raw_phone, '\D', '', 'g')
  END;
$$;


--
-- Name: rbac_caller_branch_id(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rbac_caller_branch_id() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select r.branch_id from public.rbac_caller_role() r;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: app_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_roles (
    id bigint NOT NULL,
    name text NOT NULL,
    description text,
    color text,
    is_admin boolean DEFAULT false NOT NULL,
    allowed_modules text[] DEFAULT ARRAY[]::text[] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    self_service_all_employees boolean DEFAULT false NOT NULL,
    leave_view_all_employees boolean DEFAULT false NOT NULL,
    payroll_view_all_employees boolean DEFAULT false NOT NULL,
    attendance_view_all_employees boolean DEFAULT false NOT NULL,
    performance_view_all_employees boolean DEFAULT false NOT NULL,
    disciplinary_view_all_employees boolean DEFAULT false NOT NULL,
    leave_view_own_branch boolean DEFAULT false NOT NULL,
    attendance_view_own_branch boolean DEFAULT false NOT NULL,
    performance_view_own_branch boolean DEFAULT false NOT NULL,
    disciplinary_view_own_branch boolean DEFAULT false NOT NULL,
    task_view_all_employees boolean DEFAULT false NOT NULL,
    task_view_own_branch boolean DEFAULT false NOT NULL,
    employees_manage boolean DEFAULT false NOT NULL,
    meeting_rooms_approve boolean DEFAULT false NOT NULL,
    leave_approve boolean DEFAULT false NOT NULL,
    attendance_notify boolean DEFAULT false NOT NULL,
    hiring_requests_branch_approve boolean DEFAULT false NOT NULL,
    hiring_requests_hr_review boolean DEFAULT false NOT NULL,
    hiring_requests_hr_admin_approve boolean DEFAULT false NOT NULL,
    hiring_requests_chairman_approve boolean DEFAULT false NOT NULL,
    branch_id uuid,
    work_location_id uuid,
    candidate_approval_ceo_sign boolean DEFAULT false NOT NULL,
    candidate_approval_hr_sign boolean DEFAULT false NOT NULL,
    candidate_approval_director_sign boolean DEFAULT false NOT NULL,
    candidate_approval_chairwoman_sign boolean DEFAULT false NOT NULL,
    exit_manage_settings boolean DEFAULT false NOT NULL,
    employee_manage_settings boolean DEFAULT false NOT NULL,
    disciplinary_manage_settings boolean DEFAULT false NOT NULL,
    leave_manager_endorse boolean DEFAULT false NOT NULL,
    leave_bu_admin_endorse boolean DEFAULT false NOT NULL,
    category text,
    attendance_late_reason boolean DEFAULT true NOT NULL,
    attendance_early_reason boolean DEFAULT true NOT NULL
);


--
-- Name: COLUMN app_roles.leave_approve; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.app_roles.leave_approve IS 'Stage 2: Can grant final HR Division authorization for all leave requests';


--
-- Name: COLUMN app_roles.leave_manager_endorse; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.app_roles.leave_manager_endorse IS 'Stage 1: Can review & endorse leave applications for direct team members';


--
-- Name: COLUMN app_roles.leave_bu_admin_endorse; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.app_roles.leave_bu_admin_endorse IS 'Stage 1: Can review & endorse leave applications for Department Managers at BU level';


--
-- Name: COLUMN app_roles.attendance_late_reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.app_roles.attendance_late_reason IS 'When true, this role must enter a reason for a late check-in.';


--
-- Name: COLUMN app_roles.attendance_early_reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.app_roles.attendance_early_reason IS 'When true, this role must enter a reason for an early check-out.';


--
-- Name: rbac_caller_role(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rbac_caller_role() RETURNS SETOF public.app_roles
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select ar.*
  from user_role_assignments ura
  join app_roles ar on ar.id = ura.role_id
  where ura.deleted_at is null
    and (ura.user_id = auth.uid() or lower(ura.email) = lower(auth.jwt() ->> 'email'))
  order by ura.updated_at desc
  limit 1;
$$;


--
-- Name: rbac_email_in_caller_branch(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rbac_email_in_caller_branch(p_email text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from employees e
    where e.deleted_at is null
      and e.branch_id = public.rbac_caller_branch_id()
      and e.email is not null
      and lower(e.email) = lower(p_email)
  );
$$;


--
-- Name: rbac_is_branch_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rbac_is_branch_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.rbac_caller_role() r
    where r.branch_id is not null
      and (coalesce(r.is_admin, false) or r.name ~* '(branch\s*admin|bu\s*ceo|bu\s+.*admin)')
  );
$$;


--
-- Name: rbac_is_global_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rbac_is_global_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.rbac_caller_role() r
    where r.branch_id is null and (coalesce(r.is_admin, false) or '*' = any(r.allowed_modules))
  );
$$;


--
-- Name: rbac_is_role_manager(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rbac_is_role_manager() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select public.rbac_is_global_admin() or public.rbac_is_branch_admin();
$$;


--
-- Name: rbac_role_is_locked(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rbac_role_is_locked(p_role_id bigint) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from app_roles where id = p_role_id and coalesce(is_admin, false) and branch_id is null
  );
$$;


--
-- Name: resolve_auth_user_id(text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.resolve_auth_user_id(p_employee_id text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_name text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
DECLARE
  v_uids text[];
BEGIN
  v_uids := public.resolve_auth_user_ids(p_employee_id, p_email, p_phone, p_name);
  IF v_uids IS NOT NULL AND array_length(v_uids, 1) > 0 THEN
    RETURN v_uids[1]::uuid;
  END IF;
  RETURN NULL;
END;
$$;


--
-- Name: resolve_auth_user_ids(text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.resolve_auth_user_ids(p_employee_id text DEFAULT NULL::text, p_email text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_name text DEFAULT NULL::text) RETURNS text[]
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
DECLARE
  v_phone_cleaned TEXT;
  v_emp RECORD;
  v_emp_uuid UUID;
  v_result text[] := ARRAY[]::text[];
BEGIN
  -- Look up employee record if employee_id provided
  IF p_employee_id IS NOT NULL AND TRIM(p_employee_id) <> '' THEN
    BEGIN
      v_emp_uuid := p_employee_id::uuid;
    EXCEPTION WHEN OTHERS THEN
      v_emp_uuid := NULL;
    END;

    IF v_emp_uuid IS NOT NULL THEN
      SELECT email, phone, first_name, last_name, display_name 
      INTO v_emp 
      FROM public.employees 
      WHERE id = v_emp_uuid;
    ELSE
      SELECT email, phone, first_name, last_name, display_name 
      INTO v_emp 
      FROM public.employees 
      WHERE employee_code = TRIM(p_employee_id) OR biometric_user_id = TRIM(p_employee_id);
    END IF;

    IF FOUND THEN
      p_email := COALESCE(NULLIF(TRIM(p_email), ''), v_emp.email);
      p_phone := COALESCE(NULLIF(TRIM(p_phone), ''), v_emp.phone);
      p_name  := COALESCE(NULLIF(TRIM(p_name), ''), v_emp.display_name, TRIM(CONCAT(v_emp.last_name, ' ', v_emp.first_name)));
    END IF;
  END IF;

  IF p_phone IS NOT NULL AND TRIM(p_phone) <> '' THEN
    v_phone_cleaned := regexp_replace(p_phone, '[^0-9]', '', 'g');
  END IF;

  -- Collect matching user_ids from user_role_assignments and auth.users, ordered by most recently active
  SELECT ARRAY_AGG(sub.user_id::text ORDER BY sub.last_active DESC NULLS LAST)
  INTO v_result
  FROM (
    SELECT DISTINCT u.id AS user_id, u.last_sign_in_at AS last_active
    FROM auth.users u
    LEFT JOIN public.user_role_assignments ura 
      ON ura.user_id = u.id AND ura.deleted_at IS NULL
    WHERE (
      (p_email IS NOT NULL AND TRIM(p_email) <> '' AND (
        LOWER(u.email) = LOWER(TRIM(p_email)) 
        OR LOWER(ura.email) = LOWER(TRIM(p_email))
      ))
      OR (v_phone_cleaned IS NOT NULL AND v_phone_cleaned <> '' AND (
        u.email ILIKE (v_phone_cleaned || '@phone.hrmsystem.local')
        OR ura.email ILIKE (v_phone_cleaned || '@phone.hrmsystem.local')
        OR u.raw_user_meta_data->>'phone' = v_phone_cleaned
        OR regexp_replace(COALESCE(ura.email, ''), '[^0-9]', '', 'g') LIKE ('%' || v_phone_cleaned || '%')
      ))
      OR (p_name IS NOT NULL AND TRIM(p_name) <> '' AND (
        ura.display_name ILIKE ('%' || TRIM(p_name) || '%')
        OR u.raw_user_meta_data->>'display_name' ILIKE ('%' || TRIM(p_name) || '%')
      ))
    )
  ) sub;

  RETURN COALESCE(v_result, ARRAY[]::text[]);
END;
$$;


--
-- Name: rls_auto_enable(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


--
-- Name: tasks_log_activity(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tasks_log_activity() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: touch_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;


--
-- Name: update_role_permissions(bigint, jsonb, jsonb, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_role_permissions(p_role_id bigint, p_grants jsonb DEFAULT '[]'::jsonb, p_revokes jsonb DEFAULT '[]'::jsonb, p_actor_user_id text DEFAULT NULL::text, p_actor_email text DEFAULT NULL::text) RETURNS TABLE(allowed_modules text[], permissions text[])
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: validate_asset_master_references(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_asset_master_references() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
DECLARE pair record; selected_id uuid; previous_id uuid; selected_active boolean; selected_name text; parent_id uuid; parent_active boolean; location_branch uuid;
BEGIN
  FOR pair IN SELECT * FROM (VALUES
    ('type_id','it_asset_types','type'), ('category_id','it_asset_categories','category'),
    ('condition_id','it_asset_conditions','condition'), ('purpose_id','it_asset_purposes',NULL),
    ('supplier_id','it_asset_suppliers',NULL), ('work_location_id','work_locations','site')
  ) AS refs(field_name,table_name,label_field) LOOP
    selected_id := (to_jsonb(NEW)->>pair.field_name)::uuid;
    previous_id := CASE WHEN TG_OP='UPDATE' THEN (to_jsonb(OLD)->>pair.field_name)::uuid ELSE NULL END;
    IF selected_id IS NULL THEN CONTINUE; END IF;
    IF pair.table_name='work_locations' THEN
      SELECT deleted_at IS NULL AND coalesce(lower(status),'active')='active',name,branch_id
      INTO selected_active,selected_name,location_branch FROM work_locations WHERE id=selected_id FOR SHARE;
      IF location_branch IS DISTINCT FROM NEW.branch_id THEN RAISE EXCEPTION 'Asset location must belong to its business unit' USING ERRCODE='23514'; END IF;
    ELSE
      EXECUTE format('SELECT is_active,name FROM public.%I WHERE id=$1 FOR SHARE',pair.table_name) INTO selected_active,selected_name USING selected_id;
    END IF;
    IF selected_active IS NULL THEN RAISE EXCEPTION 'Selected asset setting does not exist' USING ERRCODE='23503'; END IF;
    IF selected_id IS DISTINCT FROM previous_id AND NOT selected_active THEN RAISE EXCEPTION 'Disabled asset settings cannot be selected' USING ERRCODE='23514'; END IF;
    IF pair.label_field IS NOT NULL THEN NEW := jsonb_populate_record(NEW,jsonb_build_object(pair.label_field,selected_name)); END IF;
  END LOOP;
  IF NEW.category_id IS NOT NULL THEN
    SELECT c.type_id,t.is_active INTO parent_id,parent_active FROM it_asset_categories c JOIN it_asset_types t ON t.id=c.type_id WHERE c.id=NEW.category_id FOR SHARE OF c,t;
    IF NEW.type_id IS DISTINCT FROM parent_id THEN RAISE EXCEPTION 'Category does not belong to the selected type' USING ERRCODE='23514'; END IF;
    IF (TG_OP='INSERT' OR NEW.category_id IS DISTINCT FROM OLD.category_id OR NEW.type_id IS DISTINCT FROM OLD.type_id) AND NOT parent_active THEN
      RAISE EXCEPTION 'The category type is disabled' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$_$;


--
-- Name: audit_log_entries; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.audit_log_entries (
    instance_id uuid,
    id uuid NOT NULL,
    payload json,
    created_at timestamp with time zone,
    ip_address character varying(64) DEFAULT ''::character varying NOT NULL
);


--
-- Name: TABLE audit_log_entries; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.audit_log_entries IS 'Auth: Audit trail for user actions.';


--
-- Name: custom_oauth_providers; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.custom_oauth_providers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider_type text NOT NULL,
    identifier text NOT NULL,
    name text NOT NULL,
    client_id text NOT NULL,
    client_secret text NOT NULL,
    acceptable_client_ids text[] DEFAULT '{}'::text[] NOT NULL,
    scopes text[] DEFAULT '{}'::text[] NOT NULL,
    pkce_enabled boolean DEFAULT true NOT NULL,
    attribute_mapping jsonb DEFAULT '{}'::jsonb NOT NULL,
    authorization_params jsonb DEFAULT '{}'::jsonb NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    email_optional boolean DEFAULT false NOT NULL,
    issuer text,
    discovery_url text,
    skip_nonce_check boolean DEFAULT false NOT NULL,
    cached_discovery jsonb,
    discovery_cached_at timestamp with time zone,
    authorization_url text,
    token_url text,
    userinfo_url text,
    jwks_uri text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    custom_claims_allowlist text[] DEFAULT '{}'::text[] NOT NULL,
    client_auth_method text DEFAULT 'client_secret'::text NOT NULL,
    client_assertion_audience text,
    CONSTRAINT custom_oauth_providers_authorization_url_https CHECK (((authorization_url IS NULL) OR (authorization_url ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_authorization_url_length CHECK (((authorization_url IS NULL) OR (char_length(authorization_url) <= 2048))),
    CONSTRAINT custom_oauth_providers_client_id_length CHECK (((char_length(client_id) >= 1) AND (char_length(client_id) <= 512))),
    CONSTRAINT custom_oauth_providers_discovery_url_length CHECK (((discovery_url IS NULL) OR (char_length(discovery_url) <= 2048))),
    CONSTRAINT custom_oauth_providers_identifier_format CHECK ((identifier ~ '^[a-z0-9][a-z0-9:-]{0,48}[a-z0-9]$'::text)),
    CONSTRAINT custom_oauth_providers_issuer_length CHECK (((issuer IS NULL) OR ((char_length(issuer) >= 1) AND (char_length(issuer) <= 2048)))),
    CONSTRAINT custom_oauth_providers_jwks_uri_https CHECK (((jwks_uri IS NULL) OR (jwks_uri ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_jwks_uri_length CHECK (((jwks_uri IS NULL) OR (char_length(jwks_uri) <= 2048))),
    CONSTRAINT custom_oauth_providers_name_length CHECK (((char_length(name) >= 1) AND (char_length(name) <= 100))),
    CONSTRAINT custom_oauth_providers_oauth2_requires_endpoints CHECK (((provider_type <> 'oauth2'::text) OR ((authorization_url IS NOT NULL) AND (token_url IS NOT NULL) AND (userinfo_url IS NOT NULL)))),
    CONSTRAINT custom_oauth_providers_oidc_discovery_url_https CHECK (((provider_type <> 'oidc'::text) OR (discovery_url IS NULL) OR (discovery_url ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_oidc_issuer_https CHECK (((provider_type <> 'oidc'::text) OR (issuer IS NULL) OR (issuer ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_oidc_requires_issuer CHECK (((provider_type <> 'oidc'::text) OR (issuer IS NOT NULL))),
    CONSTRAINT custom_oauth_providers_provider_type_check CHECK ((provider_type = ANY (ARRAY['oauth2'::text, 'oidc'::text]))),
    CONSTRAINT custom_oauth_providers_token_url_https CHECK (((token_url IS NULL) OR (token_url ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_token_url_length CHECK (((token_url IS NULL) OR (char_length(token_url) <= 2048))),
    CONSTRAINT custom_oauth_providers_userinfo_url_https CHECK (((userinfo_url IS NULL) OR (userinfo_url ~~ 'https://%'::text))),
    CONSTRAINT custom_oauth_providers_userinfo_url_length CHECK (((userinfo_url IS NULL) OR (char_length(userinfo_url) <= 2048)))
);


--
-- Name: flow_state; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.flow_state (
    id uuid NOT NULL,
    user_id uuid,
    auth_code text,
    code_challenge_method auth.code_challenge_method,
    code_challenge text,
    provider_type text NOT NULL,
    provider_access_token text,
    provider_refresh_token text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    authentication_method text NOT NULL,
    auth_code_issued_at timestamp with time zone,
    invite_token text,
    referrer text,
    oauth_client_state_id uuid,
    linking_target_id uuid,
    email_optional boolean DEFAULT false NOT NULL
);


--
-- Name: TABLE flow_state; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.flow_state IS 'Stores metadata for all OAuth/SSO login flows';


--
-- Name: identities; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.identities (
    provider_id text NOT NULL,
    user_id uuid NOT NULL,
    identity_data jsonb NOT NULL,
    provider text NOT NULL,
    last_sign_in_at timestamp with time zone,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    email text GENERATED ALWAYS AS (lower((identity_data ->> 'email'::text))) STORED,
    id uuid DEFAULT gen_random_uuid() NOT NULL
);


--
-- Name: TABLE identities; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.identities IS 'Auth: Stores identities associated to a user.';


--
-- Name: COLUMN identities.email; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.identities.email IS 'Auth: Email is a generated column that references the optional email property in the identity_data';


--
-- Name: instances; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.instances (
    id uuid NOT NULL,
    uuid uuid,
    raw_base_config text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);


--
-- Name: TABLE instances; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.instances IS 'Auth: Manages users across multiple sites.';


--
-- Name: mfa_amr_claims; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_amr_claims (
    session_id uuid NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    authentication_method text NOT NULL,
    id uuid NOT NULL
);


--
-- Name: TABLE mfa_amr_claims; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.mfa_amr_claims IS 'auth: stores authenticator method reference claims for multi factor authentication';


--
-- Name: mfa_challenges; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_challenges (
    id uuid NOT NULL,
    factor_id uuid NOT NULL,
    created_at timestamp with time zone NOT NULL,
    verified_at timestamp with time zone,
    ip_address inet NOT NULL,
    otp_code text,
    web_authn_session_data jsonb
);


--
-- Name: TABLE mfa_challenges; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.mfa_challenges IS 'auth: stores metadata about challenge requests made';


--
-- Name: mfa_factors; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_factors (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    friendly_name text,
    factor_type auth.factor_type NOT NULL,
    status auth.factor_status NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    secret text,
    phone text,
    last_challenged_at timestamp with time zone,
    web_authn_credential jsonb,
    web_authn_aaguid uuid,
    last_webauthn_challenge_data jsonb
);


--
-- Name: TABLE mfa_factors; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.mfa_factors IS 'auth: stores metadata about factors';


--
-- Name: COLUMN mfa_factors.last_webauthn_challenge_data; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.mfa_factors.last_webauthn_challenge_data IS 'Stores the latest WebAuthn challenge data including attestation/assertion for customer verification';


--
-- Name: mfa_recovery_code_sets; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_recovery_code_sets (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    mfa_factor_id uuid NOT NULL,
    failed_verification_count integer DEFAULT 0 NOT NULL,
    verification_locked_until timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mfa_recovery_code_sets_failed_verification_count_check CHECK ((failed_verification_count >= 0))
);


--
-- Name: mfa_recovery_codes; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.mfa_recovery_codes (
    id uuid NOT NULL,
    mfa_recovery_code_set_id uuid NOT NULL,
    code_hash text NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: oauth_authorizations; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.oauth_authorizations (
    id uuid NOT NULL,
    authorization_id text NOT NULL,
    client_id uuid NOT NULL,
    user_id uuid,
    redirect_uri text NOT NULL,
    scope text NOT NULL,
    state text,
    resource text,
    code_challenge text,
    code_challenge_method auth.code_challenge_method,
    response_type auth.oauth_response_type DEFAULT 'code'::auth.oauth_response_type NOT NULL,
    status auth.oauth_authorization_status DEFAULT 'pending'::auth.oauth_authorization_status NOT NULL,
    authorization_code text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:03:00'::interval) NOT NULL,
    approved_at timestamp with time zone,
    nonce text,
    CONSTRAINT oauth_authorizations_authorization_code_length CHECK ((char_length(authorization_code) <= 255)),
    CONSTRAINT oauth_authorizations_code_challenge_length CHECK ((char_length(code_challenge) <= 128)),
    CONSTRAINT oauth_authorizations_expires_at_future CHECK ((expires_at > created_at)),
    CONSTRAINT oauth_authorizations_nonce_length CHECK ((char_length(nonce) <= 255)),
    CONSTRAINT oauth_authorizations_redirect_uri_length CHECK ((char_length(redirect_uri) <= 2048)),
    CONSTRAINT oauth_authorizations_resource_length CHECK ((char_length(resource) <= 2048)),
    CONSTRAINT oauth_authorizations_scope_length CHECK ((char_length(scope) <= 4096)),
    CONSTRAINT oauth_authorizations_state_length CHECK ((char_length(state) <= 4096))
);


--
-- Name: oauth_client_states; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.oauth_client_states (
    id uuid NOT NULL,
    provider_type text NOT NULL,
    code_verifier text,
    created_at timestamp with time zone NOT NULL
);


--
-- Name: TABLE oauth_client_states; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.oauth_client_states IS 'Stores OAuth states for third-party provider authentication flows where Supabase acts as the OAuth client.';


--
-- Name: oauth_clients; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.oauth_clients (
    id uuid NOT NULL,
    client_secret_hash text,
    registration_type auth.oauth_registration_type NOT NULL,
    redirect_uris text NOT NULL,
    grant_types text NOT NULL,
    client_name text,
    client_uri text,
    logo_uri text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    client_type auth.oauth_client_type DEFAULT 'confidential'::auth.oauth_client_type NOT NULL,
    token_endpoint_auth_method text NOT NULL,
    CONSTRAINT oauth_clients_client_name_length CHECK ((char_length(client_name) <= 1024)),
    CONSTRAINT oauth_clients_client_uri_length CHECK ((char_length(client_uri) <= 2048)),
    CONSTRAINT oauth_clients_logo_uri_length CHECK ((char_length(logo_uri) <= 2048)),
    CONSTRAINT oauth_clients_token_endpoint_auth_method_check CHECK ((token_endpoint_auth_method = ANY (ARRAY['client_secret_basic'::text, 'client_secret_post'::text, 'none'::text])))
);


--
-- Name: oauth_consents; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.oauth_consents (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    client_id uuid NOT NULL,
    scopes text NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_at timestamp with time zone,
    CONSTRAINT oauth_consents_revoked_after_granted CHECK (((revoked_at IS NULL) OR (revoked_at >= granted_at))),
    CONSTRAINT oauth_consents_scopes_length CHECK ((char_length(scopes) <= 2048)),
    CONSTRAINT oauth_consents_scopes_not_empty CHECK ((char_length(TRIM(BOTH FROM scopes)) > 0))
);


--
-- Name: one_time_tokens; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.one_time_tokens (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    token_type auth.one_time_token_type NOT NULL,
    token_hash text NOT NULL,
    relates_to text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone,
    link_token_hash text,
    CONSTRAINT one_time_tokens_token_hash_check CHECK ((char_length(token_hash) > 0))
);


--
-- Name: refresh_tokens; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.refresh_tokens (
    instance_id uuid,
    id bigint NOT NULL,
    token character varying(255),
    user_id character varying(255),
    revoked boolean,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    parent character varying(255),
    session_id uuid
);


--
-- Name: TABLE refresh_tokens; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.refresh_tokens IS 'Auth: Store of tokens used to refresh JWT tokens once they expire.';


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE; Schema: auth; Owner: -
--

CREATE SEQUENCE auth.refresh_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: auth; Owner: -
--

ALTER SEQUENCE auth.refresh_tokens_id_seq OWNED BY auth.refresh_tokens.id;


--
-- Name: saml_providers; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.saml_providers (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    entity_id text NOT NULL,
    metadata_xml text NOT NULL,
    metadata_url text,
    attribute_mapping jsonb,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    name_id_format text,
    dedicated_scope boolean,
    CONSTRAINT "entity_id not empty" CHECK ((char_length(entity_id) > 0)),
    CONSTRAINT "metadata_url not empty" CHECK (((metadata_url = NULL::text) OR (char_length(metadata_url) > 0))),
    CONSTRAINT "metadata_xml not empty" CHECK ((char_length(metadata_xml) > 0))
);


--
-- Name: TABLE saml_providers; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.saml_providers IS 'Auth: Manages SAML Identity Provider connections.';


--
-- Name: saml_relay_states; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.saml_relay_states (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    request_id text NOT NULL,
    for_email text,
    redirect_to text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    flow_state_id uuid,
    CONSTRAINT "request_id not empty" CHECK ((char_length(request_id) > 0))
);


--
-- Name: TABLE saml_relay_states; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.saml_relay_states IS 'Auth: Contains SAML Relay State information for each Service Provider initiated login.';


--
-- Name: schema_migrations; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.schema_migrations (
    version character varying(255) NOT NULL
);


--
-- Name: TABLE schema_migrations; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.schema_migrations IS 'Auth: Manages updates to the auth system.';


--
-- Name: scim_tokens; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.scim_tokens (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    token_hash text NOT NULL,
    prefix text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone,
    revoked_at timestamp with time zone,
    last_used_at timestamp with time zone,
    CONSTRAINT scim_tokens_expires_at_future CHECK (((expires_at IS NULL) OR (expires_at > created_at))),
    CONSTRAINT scim_tokens_revoked_after_created CHECK (((revoked_at IS NULL) OR (revoked_at >= created_at))),
    CONSTRAINT scim_tokens_token_hash_check CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text))
);


--
-- Name: scim_users; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.scim_users (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    user_id uuid,
    resource jsonb NOT NULL,
    user_name text GENERATED ALWAYS AS (lower((resource ->> 'userName'::text))) STORED NOT NULL,
    external_id text GENERATED ALWAYS AS ((resource ->> 'externalId'::text)) STORED,
    active boolean GENERATED ALWAYS AS (COALESCE(((resource ->> 'active'::text))::boolean, true)) STORED NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: sessions; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.sessions (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    factor_id uuid,
    aal auth.aal_level,
    not_after timestamp with time zone,
    refreshed_at timestamp without time zone,
    user_agent text,
    ip inet,
    tag text,
    oauth_client_id uuid,
    refresh_token_hmac_key text,
    refresh_token_counter bigint,
    scopes text,
    CONSTRAINT sessions_scopes_length CHECK ((char_length(scopes) <= 4096))
);


--
-- Name: TABLE sessions; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.sessions IS 'Auth: Stores session data associated to a user.';


--
-- Name: COLUMN sessions.not_after; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.sessions.not_after IS 'Auth: Not after is a nullable column that contains a timestamp after which the session should be regarded as expired.';


--
-- Name: COLUMN sessions.refresh_token_hmac_key; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.sessions.refresh_token_hmac_key IS 'Holds a HMAC-SHA256 key used to sign refresh tokens for this session.';


--
-- Name: COLUMN sessions.refresh_token_counter; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.sessions.refresh_token_counter IS 'Holds the ID (counter) of the last issued refresh token.';


--
-- Name: sso_domains; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.sso_domains (
    id uuid NOT NULL,
    sso_provider_id uuid NOT NULL,
    domain text NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    CONSTRAINT "domain not empty" CHECK ((char_length(domain) > 0))
);


--
-- Name: TABLE sso_domains; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.sso_domains IS 'Auth: Manages SSO email address domain mapping to an SSO Identity Provider.';


--
-- Name: sso_providers; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.sso_providers (
    id uuid NOT NULL,
    resource_id text,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    disabled boolean,
    CONSTRAINT "resource_id not empty" CHECK (((resource_id = NULL::text) OR (char_length(resource_id) > 0)))
);


--
-- Name: TABLE sso_providers; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.sso_providers IS 'Auth: Manages SSO identity provider information; see saml_providers for SAML.';


--
-- Name: COLUMN sso_providers.resource_id; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.sso_providers.resource_id IS 'Auth: Uniquely identifies a SSO provider according to a user-chosen resource ID (case insensitive), useful in infrastructure as code.';


--
-- Name: users; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.users (
    instance_id uuid,
    id uuid NOT NULL,
    aud character varying(255),
    role character varying(255),
    email character varying(255),
    encrypted_password character varying(255),
    email_confirmed_at timestamp with time zone,
    invited_at timestamp with time zone,
    confirmation_token character varying(255),
    confirmation_sent_at timestamp with time zone,
    recovery_token character varying(255),
    recovery_sent_at timestamp with time zone,
    email_change_token_new character varying(255),
    email_change character varying(255),
    email_change_sent_at timestamp with time zone,
    last_sign_in_at timestamp with time zone,
    raw_app_meta_data jsonb,
    raw_user_meta_data jsonb,
    is_super_admin boolean,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    phone text DEFAULT NULL::character varying,
    phone_confirmed_at timestamp with time zone,
    phone_change text DEFAULT ''::character varying,
    phone_change_token character varying(255) DEFAULT ''::character varying,
    phone_change_sent_at timestamp with time zone,
    confirmed_at timestamp with time zone GENERATED ALWAYS AS (LEAST(email_confirmed_at, phone_confirmed_at)) STORED,
    email_change_token_current character varying(255) DEFAULT ''::character varying,
    email_change_confirm_status smallint DEFAULT 0,
    banned_until timestamp with time zone,
    reauthentication_token character varying(255) DEFAULT ''::character varying,
    reauthentication_sent_at timestamp with time zone,
    is_sso_user boolean DEFAULT false NOT NULL,
    deleted_at timestamp with time zone,
    is_anonymous boolean DEFAULT false NOT NULL,
    CONSTRAINT users_email_change_confirm_status_check CHECK (((email_change_confirm_status >= 0) AND (email_change_confirm_status <= 2)))
);


--
-- Name: TABLE users; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON TABLE auth.users IS 'Auth: Stores user login data within a secure schema.';


--
-- Name: COLUMN users.is_sso_user; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON COLUMN auth.users.is_sso_user IS 'Auth: Set this column to true when the account comes from SSO. These accounts can have duplicate emails.';


--
-- Name: webauthn_challenges; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.webauthn_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    challenge_type text NOT NULL,
    session_data jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    CONSTRAINT webauthn_challenges_challenge_type_check CHECK ((challenge_type = ANY (ARRAY['signup'::text, 'registration'::text, 'authentication'::text])))
);


--
-- Name: webauthn_credentials; Type: TABLE; Schema: auth; Owner: -
--

CREATE TABLE auth.webauthn_credentials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    credential_id bytea NOT NULL,
    public_key bytea NOT NULL,
    attestation_type text DEFAULT ''::text NOT NULL,
    aaguid uuid,
    sign_count bigint DEFAULT 0 NOT NULL,
    transports jsonb DEFAULT '[]'::jsonb NOT NULL,
    backup_eligible boolean DEFAULT false NOT NULL,
    backed_up boolean DEFAULT false NOT NULL,
    friendly_name text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone
);


--
-- Name: al_carry_forwards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.al_carry_forwards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    from_year integer NOT NULL,
    to_year integer NOT NULL,
    year_end_balance numeric(5,1) NOT NULL,
    carried_days numeric(5,1) NOT NULL,
    forfeited_days numeric(5,1) NOT NULL,
    processed_at timestamp(6) with time zone DEFAULT now() NOT NULL,
    processed_by text,
    CONSTRAINT al_carry_forwards_balance_half_steps CHECK ((((year_end_balance * (2)::numeric) = round((year_end_balance * (2)::numeric))) AND ((carried_days * (2)::numeric) = round((carried_days * (2)::numeric))) AND ((forfeited_days * (2)::numeric) = round((forfeited_days * (2)::numeric))))),
    CONSTRAINT al_carry_forwards_carried_range CHECK (((carried_days >= (0)::numeric) AND (carried_days <= (6)::numeric))),
    CONSTRAINT al_carry_forwards_check CHECK ((to_year = (from_year + 1))),
    CONSTRAINT al_carry_forwards_forfeited_non_negative CHECK ((forfeited_days >= (0)::numeric)),
    CONSTRAINT al_carry_forwards_from_year_check CHECK (((from_year >= 1900) AND (from_year <= 2999)))
);


--
-- Name: TABLE al_carry_forwards; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.al_carry_forwards IS 'One row per employee per completed leave year. carried_days becomes carried_in for to_year.';


--
-- Name: announcement_acknowledgements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.announcement_acknowledgements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    announcement_id uuid NOT NULL,
    user_id text NOT NULL,
    accepted_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: announcements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    content text,
    category text,
    priority text DEFAULT 'normal'::text,
    author_name text,
    author_role text,
    pinned boolean DEFAULT false NOT NULL,
    visible_to text DEFAULT 'all'::text,
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    urgent_alert_hours integer DEFAULT 24 NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    branch_id uuid,
    updated_at timestamp(6) with time zone DEFAULT now() NOT NULL,
    CONSTRAINT announcements_category_check CHECK ((category = ANY (ARRAY['event'::text, 'policy'::text, 'news'::text, 'benefits'::text, 'compliance'::text, 'hr'::text, 'general'::text]))),
    CONSTRAINT announcements_priority_check CHECK ((priority = ANY (ARRAY['urgent'::text, 'high'::text, 'normal'::text]))),
    CONSTRAINT announcements_urgent_alert_hours_check CHECK (((urgent_alert_hours >= 1) AND (urgent_alert_hours <= 168))),
    CONSTRAINT announcements_visible_to_check CHECK ((visible_to = ANY (ARRAY['all'::text, 'hq'::text, 'management'::text])))
);


--
-- Name: app_access; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_access (
    id bigint NOT NULL,
    app_id bigint NOT NULL,
    employee_id uuid NOT NULL,
    access_level text DEFAULT 'user'::text,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    granted_by text,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT app_access_access_level_check CHECK ((access_level = ANY (ARRAY['viewer'::text, 'user'::text, 'admin'::text])))
);


--
-- Name: app_access_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.app_access ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.app_access_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: app_cache; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_cache (
    key character varying(255) NOT NULL,
    tag character varying(100) NOT NULL,
    value jsonb NOT NULL,
    ttl_seconds integer DEFAULT 300 NOT NULL,
    expires_at timestamp(6) with time zone NOT NULL,
    created_at timestamp(6) with time zone DEFAULT now() NOT NULL,
    updated_at timestamp(6) with time zone DEFAULT now() NOT NULL
);


--
-- Name: app_roles_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.app_roles ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.app_roles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: app_usage_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_usage_logs (
    id bigint NOT NULL,
    app_id bigint NOT NULL,
    employee_id uuid,
    action text,
    duration_minutes integer,
    logged_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: app_usage_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.app_usage_logs ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.app_usage_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: approval_flow_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.approval_flow_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    flow_id uuid NOT NULL,
    module text NOT NULL,
    priority integer NOT NULL,
    business_units text[] DEFAULT '{}'::text[] NOT NULL,
    sites text[] DEFAULT '{}'::text[] NOT NULL,
    departments text[] DEFAULT '{}'::text[] NOT NULL,
    positions text[] DEFAULT '{}'::text[] NOT NULL,
    employee_types text[] DEFAULT '{}'::text[] NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    approval_conditions text[] DEFAULT '{}'::text[] NOT NULL,
    CONSTRAINT approval_flow_assignments_module_check CHECK ((module ~ '^[a-z][a-z0-9_]{0,59}$'::text))
);


--
-- Name: COLUMN approval_flow_assignments.approval_conditions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.approval_flow_assignments.approval_conditions IS 'DEPRECATED: ignored when matching; the flow step modes decide AND/OR.';


--
-- Name: approval_flows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.approval_flows (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    steps jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: approval_instances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.approval_instances (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    flow_id uuid NOT NULL,
    module text NOT NULL,
    request_id uuid NOT NULL,
    employee_id uuid,
    requester_user_ids text[] DEFAULT '{}'::text[] NOT NULL,
    participant_user_ids text[] DEFAULT '{}'::text[] NOT NULL,
    branch_id uuid,
    request_summary jsonb NOT NULL,
    flow_snapshot jsonb NOT NULL,
    current_step integer,
    status text DEFAULT 'pending'::text NOT NULL,
    decisions jsonb DEFAULT '[]'::jsonb NOT NULL,
    version integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    CONSTRAINT approval_instances_module_check CHECK ((module ~ '^[a-z][a-z0-9_]{0,59}$'::text)),
    CONSTRAINT approval_instances_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text])))
);


--
-- Name: approval_modules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.approval_modules (
    code text NOT NULL,
    name text NOT NULL,
    is_registered boolean DEFAULT true NOT NULL,
    CONSTRAINT approval_modules_code_check CHECK ((code ~ '^[a-z][a-z0-9_]{0,59}$'::text))
);


--
-- Name: attendance_geofence_days; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_geofence_days (
    employee_id uuid NOT NULL,
    date date NOT NULL,
    state jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: attendance_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    date date DEFAULT CURRENT_DATE NOT NULL,
    clock_in time without time zone,
    clock_out time without time zone,
    status text DEFAULT 'ontime'::text NOT NULL,
    late_minutes integer DEFAULT 0,
    hours_worked numeric(5,2),
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    early_leave_minutes integer DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    work_location_id uuid,
    break_out time without time zone,
    break_in time without time zone,
    clock_in_accuracy_m double precision,
    clock_in_branch_id uuid,
    clock_in_latitude double precision,
    clock_in_longitude double precision,
    clock_out_accuracy_m double precision,
    clock_out_branch_id uuid,
    clock_out_latitude double precision,
    clock_out_longitude double precision,
    current_status text,
    early_checkout_reason text,
    shift_id uuid,
    updated_at timestamp(6) with time zone DEFAULT now() NOT NULL,
    late_reason text,
    is_late boolean DEFAULT false NOT NULL,
    is_early_checkout boolean DEFAULT false NOT NULL,
    early_minutes integer DEFAULT 0 NOT NULL,
    CONSTRAINT attendance_records_current_status_check CHECK ((current_status = ANY (ARRAY['working'::text, 'on_break'::text, 'outside_work'::text, 'outside_location'::text, 'checked_out'::text, 'absent'::text]))),
    CONSTRAINT attendance_records_status_check CHECK ((status = ANY (ARRAY['ontime'::text, 'present'::text, 'absent'::text, 'late'::text, 'half_day'::text, 'remote'::text, 'wfh'::text, 'holiday'::text])))
);


--
-- Name: attendance_schedule_overrides; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_schedule_overrides (
    employee_id uuid NOT NULL,
    date date NOT NULL,
    state text DEFAULT 'off'::text NOT NULL,
    shift_id uuid,
    updated_by text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT attendance_schedule_overrides_shift_state_check CHECK ((((state = 'off'::text) AND (shift_id IS NULL)) OR ((state = 'shift'::text) AND (shift_id IS NOT NULL)))),
    CONSTRAINT attendance_schedule_overrides_state_check CHECK ((state = ANY (ARRAY['shift'::text, 'off'::text])))
);


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    module text NOT NULL,
    action text NOT NULL,
    entity_type text,
    entity_id uuid,
    actor_name text,
    actor_role text,
    description text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    branch_id uuid,
    CONSTRAINT audit_logs_action_check CHECK (((action = ANY (ARRAY['created'::text, 'updated'::text, 'approved'::text, 'rejected'::text, 'deleted'::text, 'processed'::text, 'cancelled'::text])) OR ((module = 'it'::text) AND (action = ANY (ARRAY['Created'::text, 'Assigned'::text, 'Returned'::text, 'Updated'::text, 'Maintenance'::text, 'Status Change'::text, 'Deleted'::text, 'Record Updated'::text, 'Record Deleted'::text]))))),
    CONSTRAINT audit_logs_module_check CHECK ((module = ANY (ARRAY['hire'::text, 'leave'::text, 'payroll'::text, 'onboarding'::text, 'employees'::text, 'offboard'::text, 'it'::text, 'finance'::text, 'benefits'::text, 'tools'::text, 'unity'::text, 'branches'::text, 'settings'::text, 'meeting_rooms'::text, 'documents'::text, 'attendance'::text, 'performance'::text, 'announcements'::text, 'disciplinary'::text, 'tasks'::text, 'shifts'::text, 'reports'::text, 'roles'::text])))
);


--
-- Name: auth_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auth_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    purpose text NOT NULL,
    user_id uuid NOT NULL,
    token_hash character varying(128) NOT NULL,
    expires_at timestamp(6) with time zone NOT NULL,
    used_at timestamp(6) with time zone,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: benefit_enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.benefit_enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    plan_id uuid NOT NULL,
    employee_id uuid NOT NULL,
    status text DEFAULT 'enrolled'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT benefit_enrollments_status_check CHECK ((status = ANY (ARRAY['active'::text, 'enrolled'::text, 'opted_out'::text])))
);


--
-- Name: benefit_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.benefit_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    provider text,
    type text,
    status text DEFAULT 'active'::text NOT NULL,
    eligible_count integer DEFAULT 0,
    description text,
    coverage_amount numeric(12,2),
    employee_contribution numeric(12,2),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    branch_id uuid,
    CONSTRAINT benefit_plans_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text]))),
    CONSTRAINT benefit_plans_type_check CHECK ((type = ANY (ARRAY['health'::text, 'dental'::text, 'retirement'::text, 'wellness'::text, 'commuter'::text, 'parental'::text])))
);


--
-- Name: biometric_device_commands; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biometric_device_commands (
    id bigint NOT NULL,
    device_serial text NOT NULL,
    command text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    sent_at timestamp with time zone,
    completed_at timestamp with time zone
);


--
-- Name: biometric_device_commands_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.biometric_device_commands ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME public.biometric_device_commands_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: biometric_devices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biometric_devices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid,
    work_location_id uuid,
    device_name text NOT NULL,
    device_serial text NOT NULL,
    device_ip text,
    device_port integer DEFAULT 4370,
    device_model text,
    firmware_version text,
    user_count integer DEFAULT 0,
    fingerprint_count integer DEFAULT 0,
    log_count integer DEFAULT 0,
    status text DEFAULT 'online'::text,
    last_sync_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    alerted_offline boolean DEFAULT false,
    last_offline_alert_at timestamp with time zone,
    CONSTRAINT biometric_devices_status_check CHECK ((status = ANY (ARRAY['online'::text, 'offline'::text, 'error'::text])))
);


--
-- Name: biometric_raw_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.biometric_raw_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    device_serial text NOT NULL,
    biometric_user_id text NOT NULL,
    punch_time timestamp with time zone NOT NULL,
    punch_state integer DEFAULT 0,
    verify_type integer DEFAULT 1,
    processed boolean DEFAULT false,
    attendance_record_id uuid,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: branch_finance_policies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.branch_finance_policies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid NOT NULL,
    monthly_budget_limit numeric(14,2) DEFAULT 50000.00 NOT NULL,
    auto_approve_threshold numeric(12,2) DEFAULT 100.00 NOT NULL,
    receipt_required_above numeric(12,2) DEFAULT 25.00 NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    require_two_approvers_above numeric(12,2) DEFAULT 500.00 NOT NULL,
    allowed_categories text[] DEFAULT ARRAY['Travel'::text, 'Meals'::text, 'Office Supplies'::text, 'Software'::text, 'Equipment'::text, 'Training'::text, 'Utilities'::text, 'Marketing'::text, 'Other'::text] NOT NULL,
    policy_notes text,
    updated_by text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: branch_payroll_policies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.branch_payroll_policies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid NOT NULL,
    pay_cycle text DEFAULT 'monthly'::text NOT NULL,
    pay_day integer DEFAULT 28 NOT NULL,
    cutoff_day integer DEFAULT 25 NOT NULL,
    overtime_rate numeric(4,2) DEFAULT 1.50 NOT NULL,
    tax_rate numeric(4,2) DEFAULT 5.00 NOT NULL,
    social_security_rate numeric(4,2) DEFAULT 4.00 NOT NULL,
    health_insurance_rate numeric(4,2) DEFAULT 2.00 NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    disbursement_method text DEFAULT 'bank_transfer'::text NOT NULL,
    bank_name text,
    bank_account_number text,
    requires_two_tier_approval boolean DEFAULT true NOT NULL,
    auto_calculate_overtime boolean DEFAULT true NOT NULL,
    auto_deduct_late_penalties boolean DEFAULT false NOT NULL,
    policy_notes text,
    updated_by text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT branch_payroll_policies_cutoff_day_check CHECK (((cutoff_day >= 1) AND (cutoff_day <= 31))),
    CONSTRAINT branch_payroll_policies_disbursement_method_check CHECK ((disbursement_method = ANY (ARRAY['bank_transfer'::text, 'cash'::text, 'cheque'::text, 'direct_deposit'::text]))),
    CONSTRAINT branch_payroll_policies_pay_cycle_check CHECK ((pay_cycle = ANY (ARRAY['monthly'::text, 'bi-weekly'::text, 'semi-monthly'::text, 'weekly'::text]))),
    CONSTRAINT branch_payroll_policies_pay_day_check CHECK (((pay_day >= 1) AND (pay_day <= 31)))
);


--
-- Name: branches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.branches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    location text NOT NULL,
    manager_name text,
    employee_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    latitude numeric(9,6),
    longitude numeric(9,6),
    geofence_radius_m integer DEFAULT 100 NOT NULL,
    work_start_time time without time zone,
    work_end_time time without time zone,
    deleted_at timestamp with time zone,
    deleted_by text,
    late_grace_minutes integer DEFAULT 15,
    early_leave_grace_minutes integer DEFAULT 15,
    morning_check_in_start time without time zone DEFAULT '06:00:00'::time without time zone,
    morning_check_in_end time without time zone DEFAULT '09:00:00'::time without time zone,
    morning_check_out_start time without time zone DEFAULT '10:00:00'::time without time zone,
    morning_check_out_end time without time zone DEFAULT '12:00:00'::time without time zone,
    afternoon_check_in_start time without time zone DEFAULT '12:00:00'::time without time zone,
    afternoon_check_in_end time without time zone DEFAULT '14:00:00'::time without time zone,
    afternoon_check_out_start time without time zone DEFAULT '16:00:00'::time without time zone,
    afternoon_check_out_end time without time zone DEFAULT '18:00:00'::time without time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    logo_url text,
    company_name text,
    registration_no text,
    vat_no text,
    industry text,
    domain text,
    currency text DEFAULT 'USD'::text,
    rounding_digit integer DEFAULT 2,
    physical_address text,
    physical_city text,
    physical_province text,
    physical_postal_code text,
    physical_country text,
    mailing_address text,
    mailing_city text,
    mailing_province text,
    mailing_postal_code text,
    mailing_country text,
    phone_number text,
    email text,
    website text,
    time_zone text DEFAULT 'SE Asia Standard Time'::text,
    legal_tax_number text,
    legal_name text,
    legal_business_activity text,
    legal_address text,
    legal_phone_number text,
    legal_email text,
    break_start_time time without time zone DEFAULT '12:00:00'::time without time zone,
    break_end_time time without time zone DEFAULT '13:00:00'::time without time zone,
    is_four_punch_enabled boolean DEFAULT true,
    is_auto_checkout_enabled boolean DEFAULT true,
    auto_checkout_time time without time zone DEFAULT '18:00:00'::time without time zone,
    is_biometrics_enabled boolean DEFAULT false,
    CONSTRAINT branches_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text, 'pending'::text])))
);


--
-- Name: candidate_applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.candidate_applications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    candidate_id uuid NOT NULL,
    job_posting_id uuid,
    stage text DEFAULT 'cv_received'::text NOT NULL,
    rating integer,
    source text,
    applied_at timestamp with time zone DEFAULT now() NOT NULL,
    outcome text DEFAULT 'in_progress'::text,
    outcome_notes text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT candidate_applications_outcome_check CHECK ((outcome = ANY (ARRAY['in_progress'::text, 'hired'::text, 'rejected'::text, 'withdrawn'::text, 'on_hold'::text]))),
    CONSTRAINT candidate_applications_rating_check CHECK (((rating >= 1) AND (rating <= 5))),
    CONSTRAINT candidate_applications_stage_check CHECK ((stage = ANY (ARRAY['applied'::text, 'cv_received'::text, 'screening'::text, 'shortlisted'::text, 'interview'::text, 'hr_interview'::text, 'hiring_manager_interview'::text, 'final_interview'::text, 'selected'::text, 'candidate_approval'::text, 'salary_negotiation'::text, 'offer'::text, 'accepted'::text, 'documents'::text, 'contract'::text, 'hired'::text, 'rejected'::text])))
);


--
-- Name: candidate_approvals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.candidate_approvals (
    id text NOT NULL,
    candidate_id uuid NOT NULL,
    form_number text NOT NULL,
    branch_id uuid,
    status text DEFAULT 'draft'::text NOT NULL,
    candidate_name text NOT NULL,
    gender text DEFAULT 'Female'::text,
    position_applied text NOT NULL,
    business_unit text,
    department text,
    hiring_manager text,
    current_salary text,
    expectation_salary text,
    current_benefit text,
    notice_period text,
    education_and_skill text,
    work_experience text,
    strengths text,
    improvement text,
    overall_assessment text,
    interview_panels jsonb DEFAULT '[]'::jsonb,
    signatories jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    completed_at timestamp with time zone,
    deleted_at timestamp with time zone,
    deleted_by text,
    CONSTRAINT candidate_approvals_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'in_review'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: candidate_code_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.candidate_code_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: candidates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.candidates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_posting_id uuid,
    full_name text NOT NULL,
    email text,
    phone text,
    source text,
    stage text DEFAULT 'cv_received'::text NOT NULL,
    rating integer,
    notes text,
    applied_at timestamp with time zone DEFAULT now() NOT NULL,
    resume_url text,
    resume_name text,
    linkedin_url text,
    deleted_at timestamp with time zone,
    deleted_by text,
    documents jsonb DEFAULT '[]'::jsonb,
    candidate_code text,
    location text,
    education text,
    work_experience text,
    skills text[] DEFAULT '{}'::text[],
    languages text[] DEFAULT '{}'::text[],
    expected_salary numeric(12,2),
    notice_period text,
    assigned_recruiter_id uuid,
    tags text[] DEFAULT '{}'::text[],
    kh_name text,
    nssf_number text,
    gender text,
    date_of_birth date,
    basic_salary numeric(12,2),
    allowance text,
    bank_account_number text,
    bank_name text,
    bu_full_name text,
    code_bu text,
    contract_type text,
    current_address text,
    department text,
    division text,
    emergency_contact_name text,
    emergency_phone_number text,
    employment_type text,
    fdc_end_date date,
    handle_bu text,
    hiring_info jsonb DEFAULT '{}'::jsonb,
    hiring_status text,
    line_manager text,
    marital_status text,
    national_id_number text,
    "position" text,
    site text,
    start_date date,
    tax_method text,
    total_working_days text,
    working_hour text,
    working_location text,
    CONSTRAINT candidates_rating_check CHECK (((rating >= 1) AND (rating <= 5))),
    CONSTRAINT candidates_stage_check CHECK ((stage = ANY (ARRAY['applied'::text, 'cv_received'::text, 'screening'::text, 'shortlisted'::text, 'interview'::text, 'hr_interview'::text, 'hiring_manager_interview'::text, 'final_interview'::text, 'selected'::text, 'candidate_approval'::text, 'salary_negotiation'::text, 'offer'::text, 'accepted'::text, 'documents'::text, 'contract'::text, 'hired'::text, 'rejected'::text])))
);


--
-- Name: complaints_suggestions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.complaints_suggestions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid,
    employee_id uuid,
    type text NOT NULL,
    entry_date date DEFAULT CURRENT_DATE NOT NULL,
    target_to text NOT NULL,
    subject text NOT NULL,
    details text NOT NULL,
    suggestion text,
    remark text,
    status text DEFAULT 'pending'::text NOT NULL,
    attachment_url text,
    attachment_name text,
    recorded_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    show_identity boolean DEFAULT true,
    target_category text DEFAULT 'Employee'::text,
    CONSTRAINT complaints_suggestions_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'in_review'::text, 'resolved'::text, 'dismissed'::text]))),
    CONSTRAINT complaints_suggestions_type_check CHECK ((type = ANY (ARRAY['complaint'::text, 'suggestion'::text, 'grievance'::text])))
);


--
-- Name: contract_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contract_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid,
    name text NOT NULL,
    term text DEFAULT 'None'::text NOT NULL,
    period_months integer,
    alert_days_before integer DEFAULT 30 NOT NULL,
    template_name text,
    status text DEFAULT 'active'::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT contract_types_status_check CHECK ((status = ANY (ARRAY['active'::text, 'disabled'::text]))),
    CONSTRAINT contract_types_term_check CHECK ((term = ANY (ARRAY['None'::text, 'Probation'::text, 'FDC'::text, 'UDC'::text])))
);


--
-- Name: departments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.departments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid,
    name text NOT NULL,
    parent_department_id uuid,
    parent_department_name text,
    head_of_department_id uuid,
    head_of_department_name text,
    sort_order integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT departments_status_check CHECK ((status = ANY (ARRAY['active'::text, 'disabled'::text])))
);


--
-- Name: disciplinary_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.disciplinary_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    type text,
    title text NOT NULL,
    description text,
    severity text,
    status text DEFAULT 'open'::text NOT NULL,
    incident_date date,
    follow_up_date date,
    resolved_at timestamp with time zone,
    created_by text,
    witnesses text,
    action_taken text,
    pip_start_date date,
    pip_end_date date,
    pip_goals text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    branch_id uuid,
    warning_type text,
    warning_date date,
    action_to_take text,
    employee_promise text,
    remark text,
    document_url text,
    document_name text,
    CONSTRAINT disciplinary_records_severity_check CHECK ((severity = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text]))),
    CONSTRAINT disciplinary_records_status_check CHECK ((status = ANY (ARRAY['open'::text, 'in_progress'::text, 'resolved'::text, 'escalated'::text, 'closed'::text, 'voided'::text, 'void'::text])))
);


--
-- Name: divisions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.divisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid,
    name text NOT NULL,
    code text,
    head_of_division_id uuid,
    head_of_division_name text,
    sort_order integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT divisions_status_check CHECK ((status = ANY (ARRAY['active'::text, 'disabled'::text])))
);


--
-- Name: document_folders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_folders (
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
    branch_id uuid
);


--
-- Name: documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    category text,
    subcategory text,
    description text,
    file_name text,
    file_size_kb integer,
    file_type text,
    version text DEFAULT '1.0'::text,
    status text DEFAULT 'active'::text NOT NULL,
    visibility text DEFAULT 'all'::text,
    author_name text,
    tags text[] DEFAULT ARRAY[]::text[],
    download_count integer DEFAULT 0 NOT NULL,
    is_template boolean DEFAULT false NOT NULL,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    file_url text,
    deleted_at timestamp with time zone,
    deleted_by text,
    branch_id uuid,
    CONSTRAINT documents_file_type_check CHECK ((file_type = ANY (ARRAY['pdf'::text, 'doc'::text, 'docx'::text, 'xls'::text, 'xlsx'::text, 'csv'::text, 'ppt'::text, 'pptx'::text, 'jpg'::text, 'jpeg'::text, 'png'::text, 'gif'::text, 'webp'::text, 'svg'::text, 'txt'::text, 'md'::text, 'json'::text, 'zip'::text, 'rar'::text, 'mp4'::text, 'mp3'::text]))),
    CONSTRAINT documents_status_check CHECK ((status = ANY (ARRAY['active'::text, 'archived'::text]))),
    CONSTRAINT documents_visibility_check CHECK ((visibility = ANY (ARRAY['all'::text, 'hr_only'::text, 'managers'::text])))
);


--
-- Name: email_otps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_otps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    email text NOT NULL,
    otp_hash text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    verified boolean DEFAULT false NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: employee_attendance_location_presence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_attendance_location_presence (
    employee_id uuid NOT NULL,
    latitude double precision NOT NULL,
    longitude double precision NOT NULL,
    accuracy_m double precision,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT employee_attendance_location_presence_latitude_check CHECK (((latitude >= ('-90'::integer)::double precision) AND (latitude <= (90)::double precision))),
    CONSTRAINT employee_attendance_location_presence_longitude_check CHECK (((longitude >= ('-180'::integer)::double precision) AND (longitude <= (180)::double precision)))
);


--
-- Name: employee_exits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_exits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid,
    exit_type text NOT NULL,
    last_working_day date NOT NULL,
    reason_type text NOT NULL,
    reason_description text,
    document_url text,
    document_name text,
    status text DEFAULT 'active'::text NOT NULL,
    recorded_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_blacklisted boolean DEFAULT false,
    remark text,
    contract_type text,
    severance_pay_info jsonb DEFAULT '{}'::jsonb,
    severance_amount numeric DEFAULT 0,
    CONSTRAINT employee_exits_status_check CHECK ((status = ANY (ARRAY['active'::text, 'cancelled'::text])))
);


--
-- Name: employee_field_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_field_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    field_key text NOT NULL,
    field_label text NOT NULL,
    is_required boolean DEFAULT false NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: employee_levels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_levels (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid,
    name text NOT NULL,
    remark text,
    status text DEFAULT 'active'::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT employee_levels_status_check CHECK ((status = ANY (ARRAY['active'::text, 'disabled'::text])))
);


--
-- Name: employee_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    movement_type text NOT NULL,
    title text NOT NULL,
    effective_date date DEFAULT CURRENT_DATE NOT NULL,
    previous_values jsonb DEFAULT '{}'::jsonb NOT NULL,
    new_values jsonb DEFAULT '{}'::jsonb NOT NULL,
    remarks text,
    document_url text,
    document_name text,
    branch_id uuid,
    created_by uuid,
    created_by_name text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    employee_delta jsonb,
    application_status text,
    application_error text,
    applied_at timestamp(6) with time zone,
    authorized_by uuid,
    CONSTRAINT employee_movements_application_status_check CHECK (((application_status IS NULL) OR (application_status = ANY (ARRAY['pending'::text, 'applied'::text, 'blocked'::text])))),
    CONSTRAINT employee_movements_movement_type_check CHECK ((movement_type = ANY (ARRAY['probation'::text, 'pass_probation'::text, 'transfer'::text, 'promote'::text, 'demote'::text, 'salary_adjustment'::text, 'change_contract'::text])))
);


--
-- Name: employee_rate_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_rate_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    default_amount numeric(12,2) DEFAULT 0,
    remark text,
    status text DEFAULT 'active'::text NOT NULL,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT employee_rate_items_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text])))
);


--
-- Name: employee_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_settings (
    id text DEFAULT 'default'::text NOT NULL,
    is_show_salary_type text DEFAULT 'show'::text NOT NULL,
    employee_restrict_age integer DEFAULT 17 NOT NULL,
    alert_passport_days integer DEFAULT 60 NOT NULL,
    alert_driver_license_days integer DEFAULT 60 NOT NULL,
    alert_visa_days integer DEFAULT 60 NOT NULL,
    alert_work_permit_days integer DEFAULT 60 NOT NULL,
    alert_national_id_days integer DEFAULT 60 NOT NULL,
    alert_joining_days integer DEFAULT 45 NOT NULL,
    alert_joining_recurring boolean DEFAULT true NOT NULL,
    alert_birthday_days integer DEFAULT 30 NOT NULL,
    alert_birthday_send_message boolean DEFAULT false NOT NULL,
    auto_employee_code_enabled boolean DEFAULT true NOT NULL,
    auto_employee_code_prefix text DEFAULT ''::text,
    auto_employee_code_middle text DEFAULT ''::text,
    auto_employee_code_sequence integer DEFAULT 1889 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    field_info_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT employee_settings_is_show_salary_type_check CHECK ((is_show_salary_type = ANY (ARRAY['show'::text, 'hide'::text])))
);


--
-- Name: employee_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employee_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid,
    name character varying(255) NOT NULL,
    remark text,
    status character varying(50) DEFAULT 'active'::character varying NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: employees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employees (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    first_name text NOT NULL,
    last_name text NOT NULL,
    email text,
    phone text,
    role text,
    department text,
    branch_id uuid,
    status text DEFAULT 'active'::text NOT NULL,
    join_date date DEFAULT CURRENT_DATE NOT NULL,
    avatar_url text,
    reports_to uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    annual_leave_days integer DEFAULT 18 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    default_work_location_id uuid,
    biometric_user_id text,
    candidate_id uuid,
    candidate_code text,
    location text,
    education text,
    work_experience text,
    skills text[] DEFAULT '{}'::text[],
    languages text[] DEFAULT '{}'::text[],
    expected_salary numeric(12,2),
    notice_period text,
    resume_url text,
    resume_name text,
    kh_name text,
    nssf_number text,
    gender text,
    date_of_birth date,
    basic_salary numeric(12,2),
    nationality text DEFAULT 'Cambodian'::text,
    nssf_card_url text,
    title text DEFAULT 'Mr'::text,
    display_name text,
    foreign_name text,
    is_resident boolean DEFAULT true,
    fringe_benefit boolean DEFAULT false,
    blood_group text DEFAULT 'None'::text,
    religion text DEFAULT 'None'::text,
    employee_tax_number text,
    employee_code text,
    full_name text,
    marital_status text,
    national_id_number text,
    bank_accounts jsonb DEFAULT '[]'::jsonb,
    identifications jsonb DEFAULT '[]'::jsonb,
    permanent_address text,
    permanent_city text,
    permanent_province text,
    permanent_postal_code text,
    permanent_country text DEFAULT 'Cambodia'::text,
    same_as_present_address boolean DEFAULT true,
    home_phone text,
    office_phone text,
    emergency_contacts jsonb DEFAULT '[]'::jsonb,
    family_members jsonb DEFAULT '[]'::jsonb,
    education_history jsonb DEFAULT '[]'::jsonb,
    training_history jsonb DEFAULT '[]'::jsonb,
    employment_history jsonb DEFAULT '[]'::jsonb,
    achievement_history jsonb DEFAULT '[]'::jsonb,
    personal_attachments jsonb DEFAULT '[]'::jsonb,
    code_bu text,
    bu_full_name text,
    handle_bu text,
    division text,
    "position" text,
    site text,
    working_location text,
    working_hour text,
    total_working_days text,
    employment_type text DEFAULT 'Full Time'::text,
    start_date date,
    line_manager text,
    contract_type text DEFAULT 'FDC'::text,
    fdc_end_date date,
    contract_effective_date date,
    contract_end_date date,
    contract_rate numeric(12,2),
    contract_rate_currency text DEFAULT 'USD'::text,
    contract_rate_frequency text DEFAULT 'Monthly'::text,
    contract_rate_after numeric(12,2),
    contract_rate_after_currency text DEFAULT 'USD'::text,
    contract_rate_after_frequency text DEFAULT 'Monthly'::text,
    contract_remark text,
    hiring_status text DEFAULT 'probation'::text,
    tax_method text DEFAULT 'Resident'::text,
    allowance text,
    bank_account_number text,
    bank_name text,
    current_address text,
    emergency_contact_name text,
    emergency_phone_number text,
    documents jsonb DEFAULT '[]'::jsonb,
    payroll_structure text DEFAULT 'Standard Monthly'::text,
    apply_day_in_month boolean DEFAULT false,
    apply_working_hours_per_day boolean DEFAULT false,
    tax_salary numeric(12,2),
    tax_salary_currency text DEFAULT 'USD'::text,
    tax_salary_frequency text DEFAULT 'Monthly'::text,
    rate_items jsonb DEFAULT '[]'::jsonb,
    payroll_attachments jsonb DEFAULT '[]'::jsonb,
    register_nssf boolean DEFAULT false,
    asset_bookings jsonb DEFAULT '[]'::jsonb,
    asset_attachments jsonb DEFAULT '[]'::jsonb,
    nssf_joining_date date,
    nssf_first_name_kh text,
    nssf_last_name_kh text,
    nssf_first_name_latin text,
    nssf_last_name_latin text,
    nssf_monthly_wage_type text DEFAULT 'Formula'::text,
    nssf_monthly_wage text DEFAULT 'Taxable Salary'::text,
    nssf_seniority_pension_fund text,
    nssf_remark text,
    nssf_status text DEFAULT 'Active'::text,
    hiring_info jsonb DEFAULT '{}'::jsonb,
    shift_id uuid,
    employee_level text,
    head_of_department text,
    head_of_department_id uuid,
    leave_approval_condition text DEFAULT 'OR'::text,
    telegram_username text,
    telegram_chat_id text,
    updated_at timestamp(6) with time zone DEFAULT now() NOT NULL,
    al_confirmed_at date,
    attendance_late_exempt boolean DEFAULT false NOT NULL,
    CONSTRAINT employees_gender_check CHECK ((gender = ANY (ARRAY['Male'::text, 'Female'::text, 'Other'::text]))),
    CONSTRAINT employees_status_check CHECK (((status IS NOT NULL) AND ((length(TRIM(BOTH FROM status)) >= 1) AND (length(TRIM(BOTH FROM status)) <= 80))))
);


--
-- Name: COLUMN employees.al_confirmed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.employees.al_confirmed_at IS 'Date the employee passed probation and annual leave accrual began. NULL while on probation.';


--
-- Name: COLUMN employees.attendance_late_exempt; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.employees.attendance_late_exempt IS 'When true, this employee keeps their own shift and template schedule, but a late check-in is never flagged and never asks for a reason. The recorded clock_in is always the real check-in time.';


--
-- Name: employment_contracts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.employment_contracts (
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
    deleted_by uuid
);


--
-- Name: exit_reason_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exit_reason_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    code text,
    remark text,
    CONSTRAINT exit_reason_types_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text])))
);


--
-- Name: exit_status_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exit_status_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    code text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    color text DEFAULT '#f59e0b'::text,
    CONSTRAINT exit_status_types_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text])))
);


--
-- Name: exit_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exit_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    code text,
    status text DEFAULT 'active'::text NOT NULL,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    remark text,
    CONSTRAINT exit_types_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text])))
);


--
-- Name: expense_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.expense_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category text NOT NULL,
    branch_id uuid,
    amount numeric(12,2) NOT NULL,
    date date DEFAULT CURRENT_DATE NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    description text,
    submitted_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    CONSTRAINT expense_records_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'paid'::text, 'rejected'::text])))
);


--
-- Name: fcm_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fcm_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id text NOT NULL,
    token text NOT NULL,
    device_type text DEFAULT 'web'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: hiring_request_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.hiring_request_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: hiring_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hiring_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    department text NOT NULL,
    branch_id uuid,
    requested_by_id uuid,
    requested_by_name text NOT NULL,
    requested_by_email text,
    headcount integer DEFAULT 1 NOT NULL,
    employment_type text DEFAULT 'full-time'::text NOT NULL,
    salary_min numeric(12,2),
    salary_max numeric(12,2),
    justification text,
    urgency text DEFAULT 'medium'::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    reviewed_by text,
    reviewed_at timestamp with time zone,
    rejection_reason text,
    job_posting_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    branch_approved_by text,
    branch_approved_at timestamp with time zone,
    hr_reviewed_by text,
    hr_reviewed_at timestamp with time zone,
    hr_admin_approved_by text,
    hr_admin_approved_at timestamp with time zone,
    chairman_approved_by text,
    chairman_approved_at timestamp with time zone,
    hr_assigned_to_id uuid,
    hr_assigned_to_name text,
    requisition_id text,
    company text DEFAULT 'UNI'::text,
    business_unit text,
    division text,
    position_type text DEFAULT 'new'::text,
    replacement_for_id uuid,
    replacement_for_name text,
    location text,
    target_joining_date date,
    job_description text,
    hiring_manager_id uuid,
    hiring_manager_name text,
    assigned_recruiter_id uuid,
    assigned_recruiter_name text,
    stage_entered_at timestamp with time zone DEFAULT now(),
    jd_summary text,
    jd_responsibilities text,
    jd_requirements text,
    jd_qualifications text,
    jd_reporting_line text,
    jd_template_id uuid,
    jd_version integer DEFAULT 1,
    site text,
    employee_level text,
    contract_type text,
    employee_type text,
    CONSTRAINT hiring_requests_employment_type_check CHECK ((employment_type = ANY (ARRAY['full-time'::text, 'part-time'::text, 'contract'::text, 'internship'::text]))),
    CONSTRAINT hiring_requests_position_type_check CHECK ((position_type = ANY (ARRAY['new'::text, 'replacement'::text]))),
    CONSTRAINT hiring_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'pending_branch_review'::text, 'pending_hr_review'::text, 'pending_hr_admin_review'::text, 'pending_chairman_review'::text, 'approved'::text, 'rejected'::text, 'fulfilled'::text]))),
    CONSTRAINT hiring_requests_urgency_check CHECK ((urgency = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'urgent'::text])))
);


--
-- Name: holiday_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.holiday_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    remark text DEFAULT ''::text,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: holidays; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.holidays (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    date date NOT NULL,
    name text NOT NULL,
    local_name text,
    year integer NOT NULL,
    is_paid boolean DEFAULT true NOT NULL,
    branch_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: interviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.interviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    candidate_id uuid NOT NULL,
    interviewer_id uuid,
    scheduled_at timestamp with time zone NOT NULL,
    duration_minutes integer DEFAULT 30,
    type text DEFAULT 'video'::text,
    status text DEFAULT 'scheduled'::text NOT NULL,
    feedback text,
    score numeric(3,2),
    notes text,
    deleted_at timestamp with time zone,
    deleted_by text,
    CONSTRAINT interviews_status_check CHECK ((status = ANY (ARRAY['scheduled'::text, 'completed'::text]))),
    CONSTRAINT interviews_type_check CHECK ((type = ANY (ARRAY['video'::text, 'in-person'::text, 'phone'::text])))
);


--
-- Name: it_asset_approval_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_asset_approval_settings (
    branch_id uuid NOT NULL,
    bu_user_id uuid NOT NULL,
    finance_user_id uuid NOT NULL,
    revision uuid NOT NULL,
    updated_by uuid NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    approval_mode character varying(3) DEFAULT 'AND'::character varying NOT NULL,
    CONSTRAINT it_asset_approval_distinct_users CHECK ((bu_user_id <> finance_user_id)),
    CONSTRAINT it_asset_approval_mode_valid CHECK (((approval_mode)::text = ANY (ARRAY[('AND'::character varying)::text, ('OR'::character varying)::text])))
);


--
-- Name: it_asset_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_asset_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    asset_id uuid NOT NULL,
    employee_id uuid NOT NULL,
    assigned_at date,
    assign_note text,
    returned_at date,
    return_note text,
    assignment_event_id uuid,
    return_event_id uuid,
    assignment_deleted boolean DEFAULT false NOT NULL,
    return_deleted boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT it_asset_assignments_date_order CHECK (((assigned_at IS NULL) OR (returned_at IS NULL) OR (returned_at >= assigned_at)))
);


--
-- Name: it_asset_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_asset_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    remark text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid,
    type_id uuid NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT it_asset_categories_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0))
);


--
-- Name: it_asset_conditions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_asset_conditions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    remark text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT it_asset_conditions_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0))
);


--
-- Name: it_asset_purposes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_asset_purposes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    remark text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT it_asset_purposes_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0))
);


--
-- Name: it_asset_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_asset_requests (
    id uuid NOT NULL,
    branch_id uuid NOT NULL,
    employee_id uuid,
    value text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: it_asset_statuses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_asset_statuses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(100) NOT NULL,
    system_state character varying(20) NOT NULL,
    color character varying(20) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    is_system boolean DEFAULT false NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT it_asset_statuses_assigned_system_only CHECK ((((system_state)::text <> 'active'::text) OR is_system)),
    CONSTRAINT it_asset_statuses_color_check CHECK ((((color)::text = ANY ((ARRAY['blue'::character varying, 'green'::character varying, 'amber'::character varying, 'red'::character varying, 'purple'::character varying, 'slate'::character varying])::text[])) OR ((color)::text ~ '^#[0-9a-fA-F]{6}$'::text))),
    CONSTRAINT it_asset_statuses_system_active CHECK (((NOT is_system) OR is_active)),
    CONSTRAINT it_asset_statuses_system_state_check CHECK (((system_state)::text = ANY ((ARRAY['inventory'::character varying, 'active'::character varying, 'maintenance'::character varying, 'retired'::character varying])::text[])))
);


--
-- Name: it_asset_suppliers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_asset_suppliers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    remark text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT it_asset_suppliers_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0))
);


--
-- Name: it_asset_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_asset_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    remark text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT it_asset_types_name_check CHECK ((length(TRIM(BOTH FROM name)) > 0))
);


--
-- Name: it_assets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    asset_tag text,
    type text,
    employee_id uuid,
    branch_id uuid,
    status text DEFAULT 'inventory'::text NOT NULL,
    serial_number text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    category text,
    purchase_date date,
    description text,
    condition text DEFAULT 'New'::text,
    price numeric(12,2) DEFAULT 0,
    price_currency text DEFAULT 'USD'::text,
    site text,
    photo_url text,
    attachments jsonb DEFAULT '[]'::jsonb,
    type_id uuid,
    category_id uuid,
    condition_id uuid,
    purpose_id uuid,
    supplier_id uuid,
    work_location_id uuid,
    useful_life_months integer,
    warranty_from date,
    warranty_to date,
    remark text,
    brand text,
    branch_model text,
    specs text,
    imei character varying(32),
    phone_number character varying(40),
    use_for text,
    lifecycle_years integer,
    vendor_supplier text,
    warranty_years integer,
    asset_status_id uuid,
    condition_notes text,
    vendor_phone character varying(40),
    vendor_telegram character varying(32),
    CONSTRAINT it_assets_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inventory'::text, 'maintenance'::text, 'retired'::text]))),
    CONSTRAINT it_assets_useful_life_months_check CHECK ((useful_life_months >= 0))
);


--
-- Name: it_tickets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.it_tickets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    requester_name text,
    priority text DEFAULT 'medium'::text,
    status text DEFAULT 'open'::text NOT NULL,
    category text,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    resolved_at timestamp with time zone,
    deleted_at timestamp with time zone,
    deleted_by text,
    branch_id uuid,
    CONSTRAINT it_tickets_category_check CHECK ((category = ANY (ARRAY['Hardware'::text, 'Software'::text, 'Network'::text, 'Access'::text, 'Account'::text, 'Other'::text]))),
    CONSTRAINT it_tickets_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text]))),
    CONSTRAINT it_tickets_status_check CHECK ((status = ANY (ARRAY['open'::text, 'in_progress'::text, 'resolved'::text, 'closed'::text])))
);


--
-- Name: job_description_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_description_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    department text NOT NULL,
    business_unit text,
    branch_id uuid,
    job_summary text NOT NULL,
    responsibilities text NOT NULL,
    requirements text NOT NULL,
    qualifications text NOT NULL,
    reporting_line text,
    version integer DEFAULT 1 NOT NULL,
    created_by_name text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: job_postings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_postings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    department text,
    branch_id uuid,
    description text,
    requirements text[] DEFAULT ARRAY[]::text[] NOT NULL,
    location text,
    salary_min numeric(12,2),
    salary_max numeric(12,2),
    type text DEFAULT 'full-time'::text,
    status text DEFAULT 'active'::text NOT NULL,
    posted_at timestamp with time zone DEFAULT now() NOT NULL,
    closing_date date,
    deleted_at timestamp with time zone,
    deleted_by text,
    CONSTRAINT job_postings_status_check CHECK ((status = ANY (ARRAY['active'::text, 'interviewing'::text, 'closed'::text]))),
    CONSTRAINT job_postings_type_check CHECK ((type = ANY (ARRAY['full-time'::text, 'part-time'::text, 'contract'::text, 'internship'::text])))
);


--
-- Name: job_statuses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.job_statuses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid,
    name text NOT NULL,
    description text,
    sort_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    deleted_at timestamp with time zone,
    code text DEFAULT ''::text NOT NULL,
    color text DEFAULT '#3b82f6'::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL
);


--
-- Name: leave_approval_flows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leave_approval_flows (
    id text NOT NULL,
    unit_id text NOT NULL,
    unit_name text NOT NULL,
    is_site boolean DEFAULT false,
    flow_name text DEFAULT ''::text,
    steps jsonb DEFAULT '[]'::jsonb NOT NULL,
    apply_to jsonb DEFAULT '{"positions": ["All"], "departments": ["All"], "employee_types": ["All"]}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: leave_approval_groups; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leave_approval_groups (
    id text NOT NULL,
    flow_name text NOT NULL,
    sort_order integer DEFAULT 15,
    sites text[] DEFAULT '{}'::text[],
    departments text[] DEFAULT '{}'::text[],
    positions text[] DEFAULT '{}'::text[],
    employee_types text[] DEFAULT '{}'::text[],
    steps jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    business_units text[] DEFAULT '{}'::text[]
);


--
-- Name: leave_decision_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leave_decision_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    leave_request_id uuid NOT NULL,
    actor_employee_id uuid NOT NULL,
    idempotency_key uuid NOT NULL,
    action text NOT NULL,
    step_id text NOT NULL,
    note text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT leave_decision_events_action_check CHECK ((action = ANY (ARRAY['endorse'::text, 'approve'::text, 'reject'::text])))
);


--
-- Name: leave_decision_policies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leave_decision_policies (
    leave_request_id uuid NOT NULL,
    policy_snapshot jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: leave_entitlement_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leave_entitlement_rules (
    id text NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    leave_type_codes text[] DEFAULT '{}'::text[] NOT NULL,
    total_employee integer DEFAULT 0,
    remark text DEFAULT ''::text,
    status text DEFAULT 'Active'::text NOT NULL,
    target_criteria jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    entitlements jsonb DEFAULT '[]'::jsonb NOT NULL
);


--
-- Name: leave_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leave_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    leave_type text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    days double precision NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    period text DEFAULT 'daily'::text NOT NULL,
    start_minute integer,
    end_minute integer,
    updated_at timestamp(6) with time zone DEFAULT now() NOT NULL,
    CONSTRAINT leave_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'recorded'::text, 'rejected'::text, 'cancelled'::text])))
);


--
-- Name: leave_type_policies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leave_type_policies (
    type text NOT NULL,
    default_days integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT leave_type_policies_type_check CHECK ((type = ANY (ARRAY['sick'::text, 'maternity'::text, 'paternity'::text, 'unpaid'::text, 'bereavement'::text, 'study'::text])))
);


--
-- Name: leave_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leave_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    period_type text DEFAULT 'daily'::text NOT NULL,
    rate numeric DEFAULT 1.0 NOT NULL,
    allow_compensatory boolean DEFAULT false NOT NULL,
    is_unpaid boolean DEFAULT false NOT NULL,
    eligible_for text DEFAULT 'both'::text NOT NULL,
    excluded_contract_types text[] DEFAULT '{}'::text[] NOT NULL,
    request_in_advance boolean DEFAULT false NOT NULL,
    require_attachment boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    color text,
    short_code text,
    policy_config jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT leave_types_eligible_for_check CHECK ((eligible_for = ANY (ARRAY['both'::text, 'male'::text, 'female'::text]))),
    CONSTRAINT leave_types_period_type_check CHECK ((period_type = ANY (ARRAY['daily'::text, 'hourly'::text])))
);


--
-- Name: meeting_rooms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.meeting_rooms (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    capacity integer,
    color text DEFAULT '#0D7377'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    floor integer DEFAULT 3 NOT NULL,
    branch_id uuid,
    deleted_at timestamp with time zone,
    amenities text[] DEFAULT '{}'::text[],
    image_url text
);


--
-- Name: missions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.missions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    assigned_by uuid,
    branch_id uuid,
    mission_type text DEFAULT 'Official Mission'::text NOT NULL,
    mission_for text DEFAULT 'daily'::text NOT NULL,
    title text NOT NULL,
    description text,
    remark text,
    from_date date NOT NULL,
    to_date date NOT NULL,
    from_time text,
    to_time text,
    total_days numeric(5,2) DEFAULT 1,
    attachment_url text,
    attachment_name text,
    team_employee_ids jsonb DEFAULT '[]'::jsonb,
    status text DEFAULT 'todo'::text NOT NULL,
    priority text DEFAULT 'medium'::text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    mission_group_id uuid
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    message text,
    type text DEFAULT 'info'::text NOT NULL,
    source text,
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    entity_id uuid,
    recipient_user_id text,
    branch_id uuid,
    updated_at timestamp(6) with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notifications_source_check CHECK ((source = ANY (ARRAY['hire'::text, 'leave'::text, 'payroll'::text, 'branches'::text, 'system'::text, 'employees'::text, 'onboarding'::text, 'offboard'::text, 'finance'::text, 'it_management'::text, 'benefits'::text, 'training'::text, 'tools'::text, 'announcements'::text, 'meeting_rooms'::text, 'meeting-rooms'::text, 'password_reset'::text, 'attendance'::text, 'tasks'::text]))),
    CONSTRAINT notifications_type_check CHECK ((type = ANY (ARRAY['info'::text, 'warning'::text, 'success'::text, 'error'::text])))
);


--
-- Name: offboarding_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.offboarding_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    last_day date,
    reason text,
    status text DEFAULT 'notice_period'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT offboarding_requests_status_check CHECK ((status = ANY (ARRAY['notice_period'::text, 'exit_interview'::text, 'clearance'::text, 'completed'::text])))
);


--
-- Name: offboarding_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.offboarding_tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    offboarding_id uuid NOT NULL,
    title text NOT NULL,
    type text,
    assignee text,
    status text DEFAULT 'pending'::text NOT NULL,
    due_date date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT offboarding_tasks_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'completed'::text])))
);


--
-- Name: offer_letters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.offer_letters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    offer_number text NOT NULL,
    candidate_id uuid NOT NULL,
    candidate_name text NOT NULL,
    candidate_email text,
    candidate_phone text,
    candidate_address text,
    hiring_request_id uuid,
    job_posting_id uuid,
    job_title text NOT NULL,
    department text NOT NULL,
    division text,
    business_unit text,
    branch_id uuid,
    reporting_to text,
    employment_type text DEFAULT 'Full-time'::text NOT NULL,
    working_days text DEFAULT 'Monday to Saturday Half'::text,
    working_time text DEFAULT '8:00 am – 5:00 pm'::text,
    base_salary numeric DEFAULT 0 NOT NULL,
    probation_salary numeric,
    probation_months integer DEFAULT 3 NOT NULL,
    target_start_date date NOT NULL,
    allowances jsonb DEFAULT '[]'::jsonb,
    benefits_summary text,
    special_terms text,
    status text DEFAULT 'salary_proposal'::text NOT NULL,
    proposed_by_id uuid,
    proposed_by_name text,
    proposed_at timestamp with time zone DEFAULT now(),
    proposal_notes text,
    salary_approved_by text,
    salary_approved_at timestamp with time zone,
    salary_approval_notes text,
    hr_reviewed_by text,
    hr_reviewed_at timestamp with time zone,
    hr_review_notes text,
    management_approved_by text,
    management_approved_at timestamp with time zone,
    management_approval_notes text,
    issued_by text,
    issued_at timestamp with time zone,
    expiry_date date,
    decision_at timestamp with time zone,
    decision_notes text,
    rejection_reason text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    deleted_at timestamp with time zone,
    deleted_by text,
    signatories jsonb DEFAULT '{}'::jsonb,
    CONSTRAINT offer_letters_status_check CHECK ((status = ANY (ARRAY['salary_proposal'::text, 'pending_bu_ceo'::text, 'pending_hr_manager'::text, 'pending_hr_director'::text, 'pending_chairwoman'::text, 'approved'::text, 'issued'::text, 'accepted'::text, 'rejected'::text, 'salary_approved'::text, 'draft_letter'::text, 'hr_review'::text, 'management_approval'::text])))
);


--
-- Name: onboarding_checklist_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.onboarding_checklist_tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    onboarding_request_id uuid NOT NULL,
    task_name text NOT NULL,
    description text,
    category text,
    assigned_to text,
    assigned_to_role text,
    due_date date,
    completed boolean DEFAULT false NOT NULL,
    completed_at timestamp with time zone,
    completed_by text,
    priority text,
    sort_order integer DEFAULT 0 NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    CONSTRAINT onboarding_checklist_tasks_category_check CHECK ((category = ANY (ARRAY['documents'::text, 'it_setup'::text, 'training'::text, 'general'::text]))),
    CONSTRAINT onboarding_checklist_tasks_priority_check CHECK ((priority = ANY (ARRAY['high'::text, 'medium'::text, 'low'::text])))
);


--
-- Name: onboarding_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.onboarding_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    onboarding_request_id uuid NOT NULL,
    employee_id uuid NOT NULL,
    document_name text NOT NULL,
    document_type text,
    stage text,
    status text DEFAULT 'pending'::text NOT NULL,
    file_url text,
    file_name text,
    notes text,
    uploaded_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    due_date timestamp with time zone,
    CONSTRAINT onboarding_documents_stage_check CHECK ((stage = ANY (ARRAY['document'::text, 'it_setup'::text, 'training'::text, 'complete'::text]))),
    CONSTRAINT onboarding_documents_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'complete'::text])))
);


--
-- Name: onboarding_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.onboarding_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    stage text DEFAULT 'document'::text NOT NULL,
    day_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    requested_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    CONSTRAINT onboarding_requests_stage_check CHECK ((stage = ANY (ARRAY['document'::text, 'it_setup'::text, 'training'::text, 'complete'::text]))),
    CONSTRAINT onboarding_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'completed'::text])))
);


--
-- Name: overtime_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.overtime_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    branch_id uuid,
    overtime_type text DEFAULT 'Normal Overtime (1.5x)'::text NOT NULL,
    from_date date NOT NULL,
    to_date date NOT NULL,
    time_in time without time zone NOT NULL,
    time_out time without time zone NOT NULL,
    break_minutes integer DEFAULT 0 NOT NULL,
    overtime_hours numeric(5,2) DEFAULT 0 NOT NULL,
    reason text NOT NULL,
    remark text,
    attachment_url text,
    attachment_name text,
    status text DEFAULT 'pending'::text NOT NULL,
    approved_by uuid,
    approved_at timestamp with time zone,
    rejection_reason text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: password_reset_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.password_reset_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    email text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    requested_at timestamp with time zone DEFAULT now() NOT NULL,
    acted_at timestamp with time zone,
    acted_by uuid,
    admin_note text,
    reset_link_sent_at timestamp with time zone,
    deleted_at timestamp with time zone,
    deleted_by text,
    reset_token_hash character varying(128),
    reset_token_expires_at timestamp(6) with time zone,
    CONSTRAINT password_reset_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: payroll_approvals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_approvals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    run_id uuid NOT NULL,
    approver_name text NOT NULL,
    approver_role text,
    status text DEFAULT 'pending'::text NOT NULL,
    notes text,
    acted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT payroll_approvals_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: payroll_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    month text NOT NULL,
    base_salary numeric(12,2) DEFAULT 0 NOT NULL,
    bonus numeric(12,2) DEFAULT 0 NOT NULL,
    deductions numeric(12,2) DEFAULT 0 NOT NULL,
    gross_pay numeric(12,2) DEFAULT 0 NOT NULL,
    net_pay numeric(12,2) DEFAULT 0 NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    branch_id uuid,
    CONSTRAINT payroll_records_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'processed'::text, 'paid'::text])))
);


--
-- Name: payroll_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    period text NOT NULL,
    department text,
    total_base numeric(14,2) DEFAULT 0 NOT NULL,
    total_bonus numeric(14,2) DEFAULT 0 NOT NULL,
    total_deductions numeric(14,2) DEFAULT 0 NOT NULL,
    total_net numeric(14,2) DEFAULT 0 NOT NULL,
    employee_count integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    submitted_by text,
    submitted_at timestamp with time zone,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    branch_id uuid,
    CONSTRAINT payroll_runs_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'pending_approval'::text, 'approved'::text, 'rejected'::text, 'processed'::text])))
);


--
-- Name: performance_goals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.performance_goals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    target_date date,
    progress integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    CONSTRAINT performance_goals_progress_check CHECK (((progress >= 0) AND (progress <= 100))),
    CONSTRAINT performance_goals_status_check CHECK ((status = ANY (ARRAY['active'::text, 'completed'::text])))
);


--
-- Name: performance_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.performance_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    reviewer_id uuid,
    quarter text,
    year integer NOT NULL,
    overall_score numeric(3,2),
    communication_score numeric(3,2),
    teamwork_score numeric(3,2),
    technical_score numeric(3,2),
    leadership_score numeric(3,2),
    comments text,
    strengths text,
    areas_for_improvement text,
    status text DEFAULT 'draft'::text NOT NULL,
    submitted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT performance_reviews_quarter_check CHECK ((quarter = ANY (ARRAY['Q1'::text, 'Q2'::text, 'Q3'::text, 'Q4'::text]))),
    CONSTRAINT performance_reviews_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'submitted'::text])))
);


--
-- Name: positions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.positions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid,
    name text NOT NULL,
    tax_position text,
    status text DEFAULT 'active'::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT positions_status_check CHECK ((status = ANY (ARRAY['active'::text, 'disabled'::text])))
);


--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_permissions (
    role_id bigint NOT NULL,
    permission text NOT NULL,
    granted_by text,
    granted_at timestamp(6) with time zone DEFAULT now() NOT NULL
);


--
-- Name: room_booking_idempotency; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.room_booking_idempotency (
    actor_employee_id uuid NOT NULL,
    idempotency_key uuid NOT NULL,
    request_hash text NOT NULL,
    booking_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: room_bookings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.room_bookings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    room_id uuid NOT NULL,
    title text NOT NULL,
    booked_by uuid NOT NULL,
    date date NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    status text DEFAULT 'pending'::text NOT NULL,
    attendees_count integer DEFAULT 1,
    special_requirements text,
    refreshments text,
    approved_requirements text,
    declined_requirements text,
    approved_refreshments text,
    declined_refreshments text,
    approval_notes text,
    approved_by uuid,
    approved_at timestamp with time zone,
    rejection_reason text,
    cancelled_by uuid,
    cancelled_at timestamp with time zone,
    CONSTRAINT room_bookings_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text]))),
    CONSTRAINT room_bookings_time_valid CHECK ((end_time > start_time))
);


--
-- Name: schedule_template_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schedule_template_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    template_id uuid NOT NULL,
    employee_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    effective_from date DEFAULT '2000-01-01'::date NOT NULL,
    effective_to date,
    CONSTRAINT chk_sta_effective_range CHECK (((effective_to IS NULL) OR (effective_to >= effective_from)))
);


--
-- Name: schedule_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.schedule_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    site_id uuid,
    site_name text DEFAULT 'All'::text,
    monday text DEFAULT 'OFF'::text NOT NULL,
    tuesday text DEFAULT 'OFF'::text NOT NULL,
    wednesday text DEFAULT 'OFF'::text NOT NULL,
    thursday text DEFAULT 'OFF'::text NOT NULL,
    friday text DEFAULT 'OFF'::text NOT NULL,
    saturday text DEFAULT 'OFF'::text NOT NULL,
    sunday text DEFAULT 'OFF'::text NOT NULL,
    days jsonb DEFAULT '{}'::jsonb,
    remark text,
    status text DEFAULT 'Active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT schedule_templates_status_check CHECK ((status = ANY (ARRAY['Active'::text, 'Disabled'::text])))
);


--
-- Name: shift_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shift_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    shift_id uuid NOT NULL,
    employee_id uuid NOT NULL,
    status text DEFAULT 'scheduled'::text NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    CONSTRAINT shift_assignments_status_check CHECK ((status = ANY (ARRAY['scheduled'::text, 'completed'::text, 'cancelled'::text])))
);


--
-- Name: shifts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shifts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    branch_id uuid,
    department text,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    shift_date date NOT NULL,
    capacity integer DEFAULT 1,
    color text,
    notes text,
    deleted_at timestamp with time zone,
    deleted_by text,
    break_end time without time zone,
    break_start time without time zone,
    early_leave_grace_minutes integer DEFAULT 15,
    late_grace_minutes integer DEFAULT 15,
    required_hours numeric(4,1) DEFAULT 8,
    working_days integer[] DEFAULT ARRAY[1, 2, 3, 4, 5, 6],
    code text,
    time_table jsonb DEFAULT '[]'::jsonb,
    tolerance_rules jsonb DEFAULT '{}'::jsonb,
    must_mark_check_in boolean DEFAULT true,
    must_mark_check_out boolean DEFAULT true,
    is_overnight boolean DEFAULT false
);


--
-- Name: system_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.system_settings (
    id bigint NOT NULL,
    key text NOT NULL,
    value text,
    type text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: system_settings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.system_settings ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.system_settings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: task_activities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.task_activities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    task_id uuid NOT NULL,
    actor_id uuid,
    action text NOT NULL,
    field text NOT NULL,
    old_value text,
    new_value text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT task_activities_action_check CHECK ((action = ANY (ARRAY['created'::text, 'status_changed'::text, 'assigned'::text, 'updated'::text])))
);


--
-- Name: tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text,
    assigned_to uuid NOT NULL,
    assigned_by uuid NOT NULL,
    status text DEFAULT 'todo'::text NOT NULL,
    priority text DEFAULT 'medium'::text NOT NULL,
    due_date date,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    is_outside_work boolean DEFAULT false NOT NULL,
    work_status text,
    work_checked_in_at timestamp with time zone,
    work_checked_out_at timestamp with time zone,
    work_lat numeric(9,6),
    work_lng numeric(9,6),
    work_accuracy_m integer,
    work_address text,
    work_image_url text,
    work_check_out_lat numeric(9,6),
    work_check_out_lng numeric(9,6),
    work_check_out_accuracy_m integer,
    work_check_out_address text,
    work_check_out_image_url text,
    work_media_urls jsonb,
    work_check_out_media_urls jsonb,
    CONSTRAINT tasks_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'urgent'::text]))),
    CONSTRAINT tasks_status_check CHECK ((status = ANY (ARRAY['todo'::text, 'in_progress'::text, 'blocked'::text, 'done'::text]))),
    CONSTRAINT tasks_work_status_check CHECK ((work_status = ANY (ARRAY['checked_in'::text, 'checked_out'::text])))
);


--
-- Name: COLUMN tasks.work_media_urls; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tasks.work_media_urls IS 'Array of {url, type: "image"|"video", name} for check-in media stored in S3';


--
-- Name: COLUMN tasks.work_check_out_media_urls; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.tasks.work_check_out_media_urls IS 'Array of {url, type: "image"|"video", name} for check-out media stored in S3';


--
-- Name: telegram_attendance_alerts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.telegram_attendance_alerts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    shift_assignment_id uuid,
    employee_id uuid NOT NULL,
    shift_id uuid,
    shift_date date NOT NULL,
    alert_type text NOT NULL,
    reminder_no integer NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    schedule_key text NOT NULL,
    telegram_message_id bigint,
    responded_at timestamp with time zone,
    CONSTRAINT telegram_attendance_alerts_alert_type_check CHECK ((alert_type = ANY (ARRAY['check_in'::text, 'check_out'::text, 'outside_work'::text, 'returned_inside'::text]))),
    CONSTRAINT telegram_attendance_alerts_reminder_no_positive CHECK ((reminder_no > 0))
);


--
-- Name: telegram_employee_link_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.telegram_employee_link_tokens (
    token_hash text NOT NULL,
    employee_id uuid NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone
);


--
-- Name: telegram_reminder_deliveries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.telegram_reminder_deliveries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_key text NOT NULL,
    employee_id uuid NOT NULL,
    reminder_type text NOT NULL,
    scheduled_at timestamp with time zone NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT telegram_reminder_deliveries_reminder_type_check CHECK ((reminder_type = ANY (ARRAY['check_in'::text, 'check_out'::text])))
);


--
-- Name: terminal_device_identifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.terminal_device_identifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    device_uuid text NOT NULL,
    device_label text NOT NULL,
    manufacturer text DEFAULT 'Unknown'::text NOT NULL,
    os text NOT NULL,
    model_info text,
    status text DEFAULT 'pending'::text NOT NULL,
    registered_by uuid,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT terminal_device_identifications_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: time_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.time_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    branch_id uuid,
    approver_id uuid,
    date date NOT NULL,
    request_type text DEFAULT 'in'::text NOT NULL,
    requested_time_in time without time zone,
    requested_time_out time without time zone,
    work_location_id uuid,
    reason text NOT NULL,
    remark text,
    attachment_url text,
    attachment_name text,
    status text DEFAULT 'pending'::text NOT NULL,
    approved_by uuid,
    approved_at timestamp with time zone,
    rejection_reason text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);


--
-- Name: tool_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tool_assignments (
    id bigint NOT NULL,
    tool_id bigint NOT NULL,
    employee_id uuid NOT NULL,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_at timestamp with time zone
);


--
-- Name: tool_assignments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tool_assignments ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.tool_assignments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tool_usages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tool_usages (
    id bigint NOT NULL,
    tool_id bigint NOT NULL,
    employee_id uuid NOT NULL,
    action text,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: tool_usages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tool_usages ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.tool_usages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tools; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tools (
    id bigint NOT NULL,
    name text NOT NULL,
    description text,
    icon text,
    category text,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    branch_id uuid,
    CONSTRAINT tools_category_check CHECK ((category = ANY (ARRAY['Productivity'::text, 'Documents'::text, 'Reviews'::text, 'Finance'::text, 'Scheduling'::text, 'Compliance'::text, 'Feedback'::text, 'Hiring'::text]))),
    CONSTRAINT tools_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text])))
);


--
-- Name: tools_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.tools ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.tools_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: training_courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.training_courses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text,
    category text,
    duration_hours numeric(5,2),
    instructor text,
    format text,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    branch_id uuid,
    scheduled_date date,
    start_time text,
    end_time text,
    location text,
    created_by_name text,
    CONSTRAINT training_courses_format_check CHECK ((format = ANY (ARRAY['online'::text, 'in_person'::text, 'hybrid'::text, 'self_paced'::text]))),
    CONSTRAINT training_courses_status_check CHECK ((status = ANY (ARRAY['active'::text, 'draft'::text, 'archived'::text])))
);


--
-- Name: training_enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.training_enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    employee_id uuid NOT NULL,
    status text DEFAULT 'enrolled'::text NOT NULL,
    progress integer DEFAULT 0 NOT NULL,
    score numeric(5,2),
    enrolled_at timestamp with time zone DEFAULT now() NOT NULL,
    due_date date,
    completed_at timestamp with time zone,
    certificate_issued boolean DEFAULT false NOT NULL,
    notes text,
    deleted_at timestamp with time zone,
    deleted_by text,
    CONSTRAINT training_enrollments_progress_check CHECK (((progress >= 0) AND (progress <= 100))),
    CONSTRAINT training_enrollments_status_check CHECK ((status = ANY (ARRAY['enrolled'::text, 'in_progress'::text, 'completed'::text, 'failed'::text, 'dropped'::text])))
);


--
-- Name: unity_apps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.unity_apps (
    id bigint NOT NULL,
    name text NOT NULL,
    description text,
    category text,
    icon text,
    color text,
    integration_url text,
    docs_url text,
    status text DEFAULT 'active'::text NOT NULL,
    version text,
    vendor text,
    monthly_cost numeric(10,2),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text,
    CONSTRAINT unity_apps_category_check CHECK ((category = ANY (ARRAY['Communication'::text, 'Engineering'::text, 'Design'::text, 'Productivity'::text, 'Sales'::text, 'HR'::text, 'Security'::text]))),
    CONSTRAINT unity_apps_status_check CHECK ((status = ANY (ARRAY['active'::text, 'maintenance'::text])))
);


--
-- Name: unity_apps_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.unity_apps ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.unity_apps_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: user_role_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_role_assignments (
    id bigint NOT NULL,
    user_id uuid,
    email text NOT NULL,
    display_name text,
    role_id bigint,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text
);


--
-- Name: user_role_assignments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.user_role_assignments ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.user_role_assignments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: user_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    refresh_token_hash character varying(128) NOT NULL,
    user_agent text,
    ip text,
    expires_at timestamp(6) with time zone NOT NULL,
    revoked_at timestamp(6) with time zone,
    rotated_at timestamp(6) with time zone,
    created_at timestamp(6) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: warning_types; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.warning_types (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    alert_days_after integer DEFAULT 0 NOT NULL,
    stop_alert_days integer DEFAULT 0 NOT NULL,
    remark text DEFAULT ''::text,
    status text DEFAULT 'active'::text NOT NULL,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT warning_types_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text])))
);


--
-- Name: webauthn_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.webauthn_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    challenge text NOT NULL,
    purpose text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:05:00'::interval) NOT NULL,
    CONSTRAINT webauthn_challenges_purpose_check CHECK ((purpose = ANY (ARRAY['register'::text, 'authenticate'::text])))
);


--
-- Name: webauthn_credentials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.webauthn_credentials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    credential_id text NOT NULL,
    public_key text NOT NULL,
    counter bigint DEFAULT 0 NOT NULL,
    device_label text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone
);


--
-- Name: work_locations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.work_locations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    branch_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    work_start_time time without time zone DEFAULT '07:30:00'::time without time zone,
    break_start_time time without time zone DEFAULT '11:30:00'::time without time zone,
    break_end_time time without time zone DEFAULT '13:00:00'::time without time zone,
    work_end_time time without time zone DEFAULT '17:00:00'::time without time zone,
    is_four_punch_enabled boolean DEFAULT true,
    latitude double precision,
    longitude double precision,
    geofence_radius_m integer DEFAULT 100,
    late_grace_minutes integer DEFAULT 15,
    early_leave_grace_minutes integer DEFAULT 15,
    morning_check_in_start time without time zone DEFAULT '06:00:00'::time without time zone,
    morning_check_in_end time without time zone DEFAULT '09:00:00'::time without time zone,
    morning_check_out_start time without time zone DEFAULT '10:00:00'::time without time zone,
    morning_check_out_end time without time zone DEFAULT '12:00:00'::time without time zone,
    afternoon_check_in_start time without time zone DEFAULT '12:00:00'::time without time zone,
    afternoon_check_in_end time without time zone DEFAULT '14:00:00'::time without time zone,
    afternoon_check_out_start time without time zone DEFAULT '16:00:00'::time without time zone,
    afternoon_check_out_end time without time zone DEFAULT '18:00:00'::time without time zone,
    site_type text DEFAULT 'Store'::text,
    address text,
    city text DEFAULT 'Phnom Penh'::text,
    province text,
    postal_code text,
    country text DEFAULT 'Cambodia'::text,
    phone_number text,
    email text,
    website text,
    status text DEFAULT 'active'::text,
    asset_settings_updated_at timestamp with time zone DEFAULT now() NOT NULL,
    asset_settings_created_by uuid,
    asset_settings_updated_by uuid,
    is_auto_checkout_enabled boolean DEFAULT true,
    auto_checkout_time time without time zone DEFAULT '18:00:00'::time without time zone
);


--
-- Name: work_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.work_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    log_date date NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    activity text NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text
);


--
-- Name: working_outside; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.working_outside (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    assigned_by uuid,
    branch_id uuid,
    work_type text DEFAULT 'Outside Work'::text NOT NULL,
    title text NOT NULL,
    description text,
    work_date date DEFAULT CURRENT_DATE NOT NULL,
    status text DEFAULT 'in_progress'::text NOT NULL,
    work_status text,
    work_checked_in_at timestamp with time zone,
    work_checked_out_at timestamp with time zone,
    work_lat numeric(9,6),
    work_lng numeric(9,6),
    work_accuracy_m integer,
    work_address text,
    work_image_url text,
    work_check_out_lat numeric(9,6),
    work_check_out_lng numeric(9,6),
    work_check_out_accuracy_m integer,
    work_check_out_address text,
    work_check_out_image_url text,
    work_media_urls jsonb,
    work_check_out_media_urls jsonb,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    deleted_by text
);


--
-- Name: refresh_tokens id; Type: DEFAULT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.refresh_tokens ALTER COLUMN id SET DEFAULT nextval('auth.refresh_tokens_id_seq'::regclass);


--
-- Name: mfa_amr_claims amr_id_pk; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_amr_claims
    ADD CONSTRAINT amr_id_pk PRIMARY KEY (id);


--
-- Name: audit_log_entries audit_log_entries_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.audit_log_entries
    ADD CONSTRAINT audit_log_entries_pkey PRIMARY KEY (id);


--
-- Name: custom_oauth_providers custom_oauth_providers_identifier_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.custom_oauth_providers
    ADD CONSTRAINT custom_oauth_providers_identifier_key UNIQUE (identifier);


--
-- Name: custom_oauth_providers custom_oauth_providers_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.custom_oauth_providers
    ADD CONSTRAINT custom_oauth_providers_pkey PRIMARY KEY (id);


--
-- Name: flow_state flow_state_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.flow_state
    ADD CONSTRAINT flow_state_pkey PRIMARY KEY (id);


--
-- Name: identities identities_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.identities
    ADD CONSTRAINT identities_pkey PRIMARY KEY (id);


--
-- Name: identities identities_provider_id_provider_unique; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.identities
    ADD CONSTRAINT identities_provider_id_provider_unique UNIQUE (provider_id, provider);


--
-- Name: instances instances_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.instances
    ADD CONSTRAINT instances_pkey PRIMARY KEY (id);


--
-- Name: mfa_amr_claims mfa_amr_claims_session_id_authentication_method_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_amr_claims
    ADD CONSTRAINT mfa_amr_claims_session_id_authentication_method_pkey UNIQUE (session_id, authentication_method);


--
-- Name: mfa_challenges mfa_challenges_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_challenges
    ADD CONSTRAINT mfa_challenges_pkey PRIMARY KEY (id);


--
-- Name: mfa_factors mfa_factors_last_challenged_at_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_factors
    ADD CONSTRAINT mfa_factors_last_challenged_at_key UNIQUE (last_challenged_at);


--
-- Name: mfa_factors mfa_factors_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_factors
    ADD CONSTRAINT mfa_factors_pkey PRIMARY KEY (id);


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_mfa_factor_id_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_mfa_factor_id_key UNIQUE (mfa_factor_id);


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_pkey PRIMARY KEY (id);


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_user_id_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_user_id_key UNIQUE (user_id);


--
-- Name: mfa_recovery_codes mfa_recovery_codes_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_codes
    ADD CONSTRAINT mfa_recovery_codes_pkey PRIMARY KEY (id);


--
-- Name: oauth_authorizations oauth_authorizations_authorization_code_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_authorization_code_key UNIQUE (authorization_code);


--
-- Name: oauth_authorizations oauth_authorizations_authorization_id_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_authorization_id_key UNIQUE (authorization_id);


--
-- Name: oauth_authorizations oauth_authorizations_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_pkey PRIMARY KEY (id);


--
-- Name: oauth_client_states oauth_client_states_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_client_states
    ADD CONSTRAINT oauth_client_states_pkey PRIMARY KEY (id);


--
-- Name: oauth_clients oauth_clients_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_clients
    ADD CONSTRAINT oauth_clients_pkey PRIMARY KEY (id);


--
-- Name: oauth_consents oauth_consents_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_consents
    ADD CONSTRAINT oauth_consents_pkey PRIMARY KEY (id);


--
-- Name: oauth_consents oauth_consents_user_client_unique; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_consents
    ADD CONSTRAINT oauth_consents_user_client_unique UNIQUE (user_id, client_id);


--
-- Name: one_time_tokens one_time_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.one_time_tokens
    ADD CONSTRAINT one_time_tokens_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_token_unique; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.refresh_tokens
    ADD CONSTRAINT refresh_tokens_token_unique UNIQUE (token);


--
-- Name: saml_providers saml_providers_entity_id_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_providers
    ADD CONSTRAINT saml_providers_entity_id_key UNIQUE (entity_id);


--
-- Name: saml_providers saml_providers_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_providers
    ADD CONSTRAINT saml_providers_pkey PRIMARY KEY (id);


--
-- Name: saml_relay_states saml_relay_states_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_relay_states
    ADD CONSTRAINT saml_relay_states_pkey PRIMARY KEY (id);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: scim_tokens scim_tokens_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_tokens
    ADD CONSTRAINT scim_tokens_pkey PRIMARY KEY (id);


--
-- Name: scim_users scim_users_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_users
    ADD CONSTRAINT scim_users_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: sso_domains sso_domains_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sso_domains
    ADD CONSTRAINT sso_domains_pkey PRIMARY KEY (id);


--
-- Name: sso_providers sso_providers_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sso_providers
    ADD CONSTRAINT sso_providers_pkey PRIMARY KEY (id);


--
-- Name: users users_phone_key; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.users
    ADD CONSTRAINT users_phone_key UNIQUE (phone);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: webauthn_challenges webauthn_challenges_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.webauthn_challenges
    ADD CONSTRAINT webauthn_challenges_pkey PRIMARY KEY (id);


--
-- Name: webauthn_credentials webauthn_credentials_pkey; Type: CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.webauthn_credentials
    ADD CONSTRAINT webauthn_credentials_pkey PRIMARY KEY (id);


--
-- Name: al_carry_forwards al_carry_forwards_employee_year_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.al_carry_forwards
    ADD CONSTRAINT al_carry_forwards_employee_year_key UNIQUE (employee_id, from_year);


--
-- Name: al_carry_forwards al_carry_forwards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.al_carry_forwards
    ADD CONSTRAINT al_carry_forwards_pkey PRIMARY KEY (id);


--
-- Name: announcement_acknowledgements announcement_acknowledgements_announcement_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_acknowledgements
    ADD CONSTRAINT announcement_acknowledgements_announcement_id_user_id_key UNIQUE (announcement_id, user_id);


--
-- Name: announcement_acknowledgements announcement_acknowledgements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_acknowledgements
    ADD CONSTRAINT announcement_acknowledgements_pkey PRIMARY KEY (id);


--
-- Name: announcements announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);


--
-- Name: app_access app_access_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_access
    ADD CONSTRAINT app_access_pkey PRIMARY KEY (id);


--
-- Name: app_cache app_cache_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_cache
    ADD CONSTRAINT app_cache_pkey PRIMARY KEY (key);


--
-- Name: app_roles app_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_roles
    ADD CONSTRAINT app_roles_pkey PRIMARY KEY (id);


--
-- Name: app_usage_logs app_usage_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_usage_logs
    ADD CONSTRAINT app_usage_logs_pkey PRIMARY KEY (id);


--
-- Name: approval_flow_assignments approval_flow_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_flow_assignments
    ADD CONSTRAINT approval_flow_assignments_pkey PRIMARY KEY (id);


--
-- Name: approval_flows approval_flows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_flows
    ADD CONSTRAINT approval_flows_pkey PRIMARY KEY (id);


--
-- Name: approval_instances approval_instances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_instances
    ADD CONSTRAINT approval_instances_pkey PRIMARY KEY (id);


--
-- Name: approval_modules approval_modules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_modules
    ADD CONSTRAINT approval_modules_pkey PRIMARY KEY (code);


--
-- Name: attendance_geofence_days attendance_geofence_days_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_geofence_days
    ADD CONSTRAINT attendance_geofence_days_pkey PRIMARY KEY (employee_id, date);


--
-- Name: attendance_records attendance_records_employee_date_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_employee_date_unique UNIQUE (employee_id, date);


--
-- Name: attendance_records attendance_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_pkey PRIMARY KEY (id);


--
-- Name: attendance_schedule_overrides attendance_schedule_overrides_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_schedule_overrides
    ADD CONSTRAINT attendance_schedule_overrides_pkey PRIMARY KEY (employee_id, date);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: auth_tokens auth_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_tokens
    ADD CONSTRAINT auth_tokens_pkey PRIMARY KEY (id);


--
-- Name: auth_tokens auth_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_tokens
    ADD CONSTRAINT auth_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: benefit_enrollments benefit_enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.benefit_enrollments
    ADD CONSTRAINT benefit_enrollments_pkey PRIMARY KEY (id);


--
-- Name: benefit_plans benefit_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.benefit_plans
    ADD CONSTRAINT benefit_plans_pkey PRIMARY KEY (id);


--
-- Name: biometric_device_commands biometric_device_commands_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biometric_device_commands
    ADD CONSTRAINT biometric_device_commands_pkey PRIMARY KEY (id);


--
-- Name: biometric_devices biometric_devices_device_serial_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biometric_devices
    ADD CONSTRAINT biometric_devices_device_serial_key UNIQUE (device_serial);


--
-- Name: biometric_devices biometric_devices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biometric_devices
    ADD CONSTRAINT biometric_devices_pkey PRIMARY KEY (id);


--
-- Name: biometric_raw_logs biometric_raw_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biometric_raw_logs
    ADD CONSTRAINT biometric_raw_logs_pkey PRIMARY KEY (id);


--
-- Name: branch_finance_policies branch_finance_policies_branch_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.branch_finance_policies
    ADD CONSTRAINT branch_finance_policies_branch_id_key UNIQUE (branch_id);


--
-- Name: branch_finance_policies branch_finance_policies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.branch_finance_policies
    ADD CONSTRAINT branch_finance_policies_pkey PRIMARY KEY (id);


--
-- Name: branch_payroll_policies branch_payroll_policies_branch_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.branch_payroll_policies
    ADD CONSTRAINT branch_payroll_policies_branch_id_key UNIQUE (branch_id);


--
-- Name: branch_payroll_policies branch_payroll_policies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.branch_payroll_policies
    ADD CONSTRAINT branch_payroll_policies_pkey PRIMARY KEY (id);


--
-- Name: branches branches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.branches
    ADD CONSTRAINT branches_pkey PRIMARY KEY (id);


--
-- Name: candidate_applications candidate_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidate_applications
    ADD CONSTRAINT candidate_applications_pkey PRIMARY KEY (id);


--
-- Name: candidate_approvals candidate_approvals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidate_approvals
    ADD CONSTRAINT candidate_approvals_pkey PRIMARY KEY (id);


--
-- Name: candidates candidates_candidate_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidates
    ADD CONSTRAINT candidates_candidate_code_key UNIQUE (candidate_code);


--
-- Name: candidates candidates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidates
    ADD CONSTRAINT candidates_pkey PRIMARY KEY (id);


--
-- Name: complaints_suggestions complaints_suggestions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints_suggestions
    ADD CONSTRAINT complaints_suggestions_pkey PRIMARY KEY (id);


--
-- Name: contract_types contract_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contract_types
    ADD CONSTRAINT contract_types_pkey PRIMARY KEY (id);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: disciplinary_records disciplinary_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disciplinary_records
    ADD CONSTRAINT disciplinary_records_pkey PRIMARY KEY (id);


--
-- Name: divisions divisions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.divisions
    ADD CONSTRAINT divisions_pkey PRIMARY KEY (id);


--
-- Name: document_folders document_folders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_folders
    ADD CONSTRAINT document_folders_pkey PRIMARY KEY (id);


--
-- Name: documents documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_pkey PRIMARY KEY (id);


--
-- Name: email_otps email_otps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_otps
    ADD CONSTRAINT email_otps_pkey PRIMARY KEY (id);


--
-- Name: employee_attendance_location_presence employee_attendance_location_presence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_attendance_location_presence
    ADD CONSTRAINT employee_attendance_location_presence_pkey PRIMARY KEY (employee_id);


--
-- Name: employee_exits employee_exits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_exits
    ADD CONSTRAINT employee_exits_pkey PRIMARY KEY (id);


--
-- Name: employee_field_settings employee_field_settings_key_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_field_settings
    ADD CONSTRAINT employee_field_settings_key_unique UNIQUE (field_key);


--
-- Name: employee_field_settings employee_field_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_field_settings
    ADD CONSTRAINT employee_field_settings_pkey PRIMARY KEY (id);


--
-- Name: employee_levels employee_levels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_levels
    ADD CONSTRAINT employee_levels_pkey PRIMARY KEY (id);


--
-- Name: employee_movements employee_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_movements
    ADD CONSTRAINT employee_movements_pkey PRIMARY KEY (id);


--
-- Name: employee_rate_items employee_rate_items_name_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_rate_items
    ADD CONSTRAINT employee_rate_items_name_unique UNIQUE (name);


--
-- Name: employee_rate_items employee_rate_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_rate_items
    ADD CONSTRAINT employee_rate_items_pkey PRIMARY KEY (id);


--
-- Name: employee_settings employee_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_settings
    ADD CONSTRAINT employee_settings_pkey PRIMARY KEY (id);


--
-- Name: employee_types employee_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_types
    ADD CONSTRAINT employee_types_pkey PRIMARY KEY (id);


--
-- Name: employees employees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_pkey PRIMARY KEY (id);


--
-- Name: employment_contracts employment_contracts_contract_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_contracts
    ADD CONSTRAINT employment_contracts_contract_number_key UNIQUE (contract_number);


--
-- Name: employment_contracts employment_contracts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_contracts
    ADD CONSTRAINT employment_contracts_pkey PRIMARY KEY (id);


--
-- Name: exit_reason_types exit_reason_types_name_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exit_reason_types
    ADD CONSTRAINT exit_reason_types_name_unique UNIQUE (name);


--
-- Name: exit_reason_types exit_reason_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exit_reason_types
    ADD CONSTRAINT exit_reason_types_pkey PRIMARY KEY (id);


--
-- Name: exit_status_types exit_status_types_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exit_status_types
    ADD CONSTRAINT exit_status_types_code_key UNIQUE (code);


--
-- Name: exit_status_types exit_status_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exit_status_types
    ADD CONSTRAINT exit_status_types_pkey PRIMARY KEY (id);


--
-- Name: exit_types exit_types_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exit_types
    ADD CONSTRAINT exit_types_name_key UNIQUE (name);


--
-- Name: exit_types exit_types_name_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exit_types
    ADD CONSTRAINT exit_types_name_unique UNIQUE (name);


--
-- Name: exit_types exit_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exit_types
    ADD CONSTRAINT exit_types_pkey PRIMARY KEY (id);


--
-- Name: expense_records expense_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expense_records
    ADD CONSTRAINT expense_records_pkey PRIMARY KEY (id);


--
-- Name: fcm_tokens fcm_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fcm_tokens
    ADD CONSTRAINT fcm_tokens_pkey PRIMARY KEY (id);


--
-- Name: fcm_tokens fcm_tokens_user_id_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fcm_tokens
    ADD CONSTRAINT fcm_tokens_user_id_token_key UNIQUE (user_id, token);


--
-- Name: hiring_requests hiring_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_pkey PRIMARY KEY (id);


--
-- Name: hiring_requests hiring_requests_requisition_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_requisition_id_key UNIQUE (requisition_id);


--
-- Name: holiday_types holiday_types_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.holiday_types
    ADD CONSTRAINT holiday_types_code_key UNIQUE (code);


--
-- Name: holiday_types holiday_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.holiday_types
    ADD CONSTRAINT holiday_types_pkey PRIMARY KEY (id);


--
-- Name: holidays holidays_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.holidays
    ADD CONSTRAINT holidays_pkey PRIMARY KEY (id);


--
-- Name: interviews interviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interviews
    ADD CONSTRAINT interviews_pkey PRIMARY KEY (id);


--
-- Name: it_asset_approval_settings it_asset_approval_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_approval_settings
    ADD CONSTRAINT it_asset_approval_settings_pkey PRIMARY KEY (branch_id);


--
-- Name: it_asset_assignments it_asset_assignments_assignment_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_assignments
    ADD CONSTRAINT it_asset_assignments_assignment_event_id_key UNIQUE (assignment_event_id);


--
-- Name: it_asset_assignments it_asset_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_assignments
    ADD CONSTRAINT it_asset_assignments_pkey PRIMARY KEY (id);


--
-- Name: it_asset_assignments it_asset_assignments_return_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_assignments
    ADD CONSTRAINT it_asset_assignments_return_event_id_key UNIQUE (return_event_id);


--
-- Name: it_asset_categories it_asset_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_categories
    ADD CONSTRAINT it_asset_categories_pkey PRIMARY KEY (id);


--
-- Name: it_asset_conditions it_asset_conditions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_conditions
    ADD CONSTRAINT it_asset_conditions_pkey PRIMARY KEY (id);


--
-- Name: it_asset_purposes it_asset_purposes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_purposes
    ADD CONSTRAINT it_asset_purposes_pkey PRIMARY KEY (id);


--
-- Name: it_asset_requests it_asset_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_requests
    ADD CONSTRAINT it_asset_requests_pkey PRIMARY KEY (id);


--
-- Name: it_asset_statuses it_asset_statuses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_statuses
    ADD CONSTRAINT it_asset_statuses_pkey PRIMARY KEY (id);


--
-- Name: it_asset_suppliers it_asset_suppliers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_suppliers
    ADD CONSTRAINT it_asset_suppliers_pkey PRIMARY KEY (id);


--
-- Name: it_asset_types it_asset_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_types
    ADD CONSTRAINT it_asset_types_pkey PRIMARY KEY (id);


--
-- Name: it_assets it_assets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_pkey PRIMARY KEY (id);


--
-- Name: it_tickets it_tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_tickets
    ADD CONSTRAINT it_tickets_pkey PRIMARY KEY (id);


--
-- Name: job_description_templates job_description_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_description_templates
    ADD CONSTRAINT job_description_templates_pkey PRIMARY KEY (id);


--
-- Name: job_postings job_postings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_postings
    ADD CONSTRAINT job_postings_pkey PRIMARY KEY (id);


--
-- Name: job_statuses job_statuses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_statuses
    ADD CONSTRAINT job_statuses_pkey PRIMARY KEY (id);


--
-- Name: leave_approval_flows leave_approval_flows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_approval_flows
    ADD CONSTRAINT leave_approval_flows_pkey PRIMARY KEY (id);


--
-- Name: leave_approval_flows leave_approval_flows_unit_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_approval_flows
    ADD CONSTRAINT leave_approval_flows_unit_id_unique UNIQUE (unit_id);


--
-- Name: leave_approval_groups leave_approval_groups_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_approval_groups
    ADD CONSTRAINT leave_approval_groups_pkey PRIMARY KEY (id);


--
-- Name: leave_decision_events leave_decision_events_actor_employee_id_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_decision_events
    ADD CONSTRAINT leave_decision_events_actor_employee_id_idempotency_key_key UNIQUE (actor_employee_id, idempotency_key);


--
-- Name: leave_decision_events leave_decision_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_decision_events
    ADD CONSTRAINT leave_decision_events_pkey PRIMARY KEY (id);


--
-- Name: leave_decision_policies leave_decision_policies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_decision_policies
    ADD CONSTRAINT leave_decision_policies_pkey PRIMARY KEY (leave_request_id);


--
-- Name: leave_entitlement_rules leave_entitlement_rules_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_entitlement_rules
    ADD CONSTRAINT leave_entitlement_rules_code_key UNIQUE (code);


--
-- Name: leave_entitlement_rules leave_entitlement_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_entitlement_rules
    ADD CONSTRAINT leave_entitlement_rules_pkey PRIMARY KEY (id);


--
-- Name: leave_requests leave_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_requests
    ADD CONSTRAINT leave_requests_pkey PRIMARY KEY (id);


--
-- Name: leave_type_policies leave_type_policies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_type_policies
    ADD CONSTRAINT leave_type_policies_pkey PRIMARY KEY (type);


--
-- Name: leave_types leave_types_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_types
    ADD CONSTRAINT leave_types_code_key UNIQUE (code);


--
-- Name: leave_types leave_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_types
    ADD CONSTRAINT leave_types_pkey PRIMARY KEY (id);


--
-- Name: meeting_rooms meeting_rooms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meeting_rooms
    ADD CONSTRAINT meeting_rooms_pkey PRIMARY KEY (id);


--
-- Name: missions missions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: offboarding_requests offboarding_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offboarding_requests
    ADD CONSTRAINT offboarding_requests_pkey PRIMARY KEY (id);


--
-- Name: offboarding_tasks offboarding_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offboarding_tasks
    ADD CONSTRAINT offboarding_tasks_pkey PRIMARY KEY (id);


--
-- Name: offer_letters offer_letters_offer_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_letters
    ADD CONSTRAINT offer_letters_offer_number_key UNIQUE (offer_number);


--
-- Name: offer_letters offer_letters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_letters
    ADD CONSTRAINT offer_letters_pkey PRIMARY KEY (id);


--
-- Name: onboarding_checklist_tasks onboarding_checklist_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.onboarding_checklist_tasks
    ADD CONSTRAINT onboarding_checklist_tasks_pkey PRIMARY KEY (id);


--
-- Name: onboarding_documents onboarding_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.onboarding_documents
    ADD CONSTRAINT onboarding_documents_pkey PRIMARY KEY (id);


--
-- Name: onboarding_requests onboarding_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.onboarding_requests
    ADD CONSTRAINT onboarding_requests_pkey PRIMARY KEY (id);


--
-- Name: overtime_records overtime_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overtime_records
    ADD CONSTRAINT overtime_records_pkey PRIMARY KEY (id);


--
-- Name: password_reset_requests password_reset_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_requests
    ADD CONSTRAINT password_reset_requests_pkey PRIMARY KEY (id);


--
-- Name: payroll_approvals payroll_approvals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_approvals
    ADD CONSTRAINT payroll_approvals_pkey PRIMARY KEY (id);


--
-- Name: payroll_records payroll_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_records
    ADD CONSTRAINT payroll_records_pkey PRIMARY KEY (id);


--
-- Name: payroll_runs payroll_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_runs
    ADD CONSTRAINT payroll_runs_pkey PRIMARY KEY (id);


--
-- Name: performance_goals performance_goals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performance_goals
    ADD CONSTRAINT performance_goals_pkey PRIMARY KEY (id);


--
-- Name: performance_reviews performance_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performance_reviews
    ADD CONSTRAINT performance_reviews_pkey PRIMARY KEY (id);


--
-- Name: positions positions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.positions
    ADD CONSTRAINT positions_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (role_id, permission);


--
-- Name: room_booking_idempotency room_booking_idempotency_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room_booking_idempotency
    ADD CONSTRAINT room_booking_idempotency_pkey PRIMARY KEY (actor_employee_id, idempotency_key);


--
-- Name: room_bookings room_bookings_no_overlap; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room_bookings
    ADD CONSTRAINT room_bookings_no_overlap EXCLUDE USING gist (room_id WITH =, tsrange((date + start_time), (date + end_time)) WITH &&) WHERE ((status = ANY (ARRAY['pending'::text, 'approved'::text])));


--
-- Name: room_bookings room_bookings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room_bookings
    ADD CONSTRAINT room_bookings_pkey PRIMARY KEY (id);


--
-- Name: schedule_template_assignments schedule_template_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_template_assignments
    ADD CONSTRAINT schedule_template_assignments_pkey PRIMARY KEY (id);


--
-- Name: schedule_templates schedule_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_templates
    ADD CONSTRAINT schedule_templates_pkey PRIMARY KEY (id);


--
-- Name: shift_assignments shift_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shift_assignments
    ADD CONSTRAINT shift_assignments_pkey PRIMARY KEY (id);


--
-- Name: shifts shifts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shifts
    ADD CONSTRAINT shifts_pkey PRIMARY KEY (id);


--
-- Name: system_settings system_settings_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_key_key UNIQUE (key);


--
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (id);


--
-- Name: task_activities task_activities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_activities
    ADD CONSTRAINT task_activities_pkey PRIMARY KEY (id);


--
-- Name: tasks tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);


--
-- Name: telegram_attendance_alerts telegram_attendance_alerts_once_per_reminder; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_attendance_alerts
    ADD CONSTRAINT telegram_attendance_alerts_once_per_reminder UNIQUE (schedule_key, shift_date, alert_type, reminder_no);


--
-- Name: telegram_attendance_alerts telegram_attendance_alerts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_attendance_alerts
    ADD CONSTRAINT telegram_attendance_alerts_pkey PRIMARY KEY (id);


--
-- Name: telegram_employee_link_tokens telegram_employee_link_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_employee_link_tokens
    ADD CONSTRAINT telegram_employee_link_tokens_pkey PRIMARY KEY (token_hash);


--
-- Name: telegram_reminder_deliveries telegram_reminder_deliveries_event_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_reminder_deliveries
    ADD CONSTRAINT telegram_reminder_deliveries_event_key_key UNIQUE (event_key);


--
-- Name: telegram_reminder_deliveries telegram_reminder_deliveries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_reminder_deliveries
    ADD CONSTRAINT telegram_reminder_deliveries_pkey PRIMARY KEY (id);


--
-- Name: terminal_device_identifications terminal_device_identifications_device_uuid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.terminal_device_identifications
    ADD CONSTRAINT terminal_device_identifications_device_uuid_key UNIQUE (device_uuid);


--
-- Name: terminal_device_identifications terminal_device_identifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.terminal_device_identifications
    ADD CONSTRAINT terminal_device_identifications_pkey PRIMARY KEY (id);


--
-- Name: time_requests time_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.time_requests
    ADD CONSTRAINT time_requests_pkey PRIMARY KEY (id);


--
-- Name: tool_assignments tool_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_assignments
    ADD CONSTRAINT tool_assignments_pkey PRIMARY KEY (id);


--
-- Name: tool_usages tool_usages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_usages
    ADD CONSTRAINT tool_usages_pkey PRIMARY KEY (id);


--
-- Name: tools tools_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tools
    ADD CONSTRAINT tools_pkey PRIMARY KEY (id);


--
-- Name: training_courses training_courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_courses
    ADD CONSTRAINT training_courses_pkey PRIMARY KEY (id);


--
-- Name: training_enrollments training_enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_enrollments
    ADD CONSTRAINT training_enrollments_pkey PRIMARY KEY (id);


--
-- Name: unity_apps unity_apps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unity_apps
    ADD CONSTRAINT unity_apps_pkey PRIMARY KEY (id);


--
-- Name: user_role_assignments user_role_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_pkey PRIMARY KEY (id);


--
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (id);


--
-- Name: user_sessions user_sessions_refresh_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_refresh_token_hash_key UNIQUE (refresh_token_hash);


--
-- Name: warning_types warning_types_name_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.warning_types
    ADD CONSTRAINT warning_types_name_unique UNIQUE (name);


--
-- Name: warning_types warning_types_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.warning_types
    ADD CONSTRAINT warning_types_pkey PRIMARY KEY (id);


--
-- Name: webauthn_challenges webauthn_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webauthn_challenges
    ADD CONSTRAINT webauthn_challenges_pkey PRIMARY KEY (id);


--
-- Name: webauthn_credentials webauthn_credentials_credential_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webauthn_credentials
    ADD CONSTRAINT webauthn_credentials_credential_id_key UNIQUE (credential_id);


--
-- Name: webauthn_credentials webauthn_credentials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webauthn_credentials
    ADD CONSTRAINT webauthn_credentials_pkey PRIMARY KEY (id);


--
-- Name: work_locations work_locations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_locations
    ADD CONSTRAINT work_locations_pkey PRIMARY KEY (id);


--
-- Name: work_logs work_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_logs
    ADD CONSTRAINT work_logs_pkey PRIMARY KEY (id);


--
-- Name: working_outside working_outside_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.working_outside
    ADD CONSTRAINT working_outside_pkey PRIMARY KEY (id);


--
-- Name: audit_logs_instance_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX audit_logs_instance_id_idx ON auth.audit_log_entries USING btree (instance_id);


--
-- Name: confirmation_token_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX confirmation_token_idx ON auth.users USING btree (confirmation_token) WHERE ((confirmation_token)::text !~ '^[0-9 ]*$'::text);


--
-- Name: custom_oauth_providers_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX custom_oauth_providers_created_at_idx ON auth.custom_oauth_providers USING btree (created_at);


--
-- Name: custom_oauth_providers_enabled_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX custom_oauth_providers_enabled_idx ON auth.custom_oauth_providers USING btree (enabled);


--
-- Name: custom_oauth_providers_identifier_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX custom_oauth_providers_identifier_idx ON auth.custom_oauth_providers USING btree (identifier);


--
-- Name: custom_oauth_providers_provider_type_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX custom_oauth_providers_provider_type_idx ON auth.custom_oauth_providers USING btree (provider_type);


--
-- Name: email_change_token_current_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX email_change_token_current_idx ON auth.users USING btree (email_change_token_current) WHERE ((email_change_token_current)::text !~ '^[0-9 ]*$'::text);


--
-- Name: email_change_token_new_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX email_change_token_new_idx ON auth.users USING btree (email_change_token_new) WHERE ((email_change_token_new)::text !~ '^[0-9 ]*$'::text);


--
-- Name: factor_id_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX factor_id_created_at_idx ON auth.mfa_factors USING btree (user_id, created_at);


--
-- Name: flow_state_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX flow_state_created_at_idx ON auth.flow_state USING btree (created_at DESC);


--
-- Name: identities_email_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX identities_email_idx ON auth.identities USING btree (email text_pattern_ops);


--
-- Name: INDEX identities_email_idx; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON INDEX auth.identities_email_idx IS 'Auth: Ensures indexed queries on the email column';


--
-- Name: identities_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX identities_user_id_idx ON auth.identities USING btree (user_id);


--
-- Name: idx_auth_code; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_auth_code ON auth.flow_state USING btree (auth_code);


--
-- Name: idx_oauth_client_states_created_at; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_oauth_client_states_created_at ON auth.oauth_client_states USING btree (created_at);


--
-- Name: idx_user_id_auth_method; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_user_id_auth_method ON auth.flow_state USING btree (user_id, authentication_method);


--
-- Name: idx_users_created_at_desc; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_users_created_at_desc ON auth.users USING btree (created_at DESC);


--
-- Name: idx_users_email; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_users_email ON auth.users USING btree (email);


--
-- Name: idx_users_last_sign_in_at_desc; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_users_last_sign_in_at_desc ON auth.users USING btree (last_sign_in_at DESC);


--
-- Name: idx_users_name; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX idx_users_name ON auth.users USING btree (((raw_user_meta_data ->> 'name'::text))) WHERE ((raw_user_meta_data ->> 'name'::text) IS NOT NULL);


--
-- Name: mfa_challenge_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX mfa_challenge_created_at_idx ON auth.mfa_challenges USING btree (created_at DESC);


--
-- Name: mfa_factors_user_friendly_name_unique; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX mfa_factors_user_friendly_name_unique ON auth.mfa_factors USING btree (friendly_name, user_id) WHERE (TRIM(BOTH FROM friendly_name) <> ''::text);


--
-- Name: mfa_factors_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX mfa_factors_user_id_idx ON auth.mfa_factors USING btree (user_id);


--
-- Name: mfa_recovery_codes_set_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX mfa_recovery_codes_set_id_idx ON auth.mfa_recovery_codes USING btree (mfa_recovery_code_set_id);


--
-- Name: oauth_auth_pending_exp_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_auth_pending_exp_idx ON auth.oauth_authorizations USING btree (expires_at) WHERE (status = 'pending'::auth.oauth_authorization_status);


--
-- Name: oauth_clients_deleted_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_clients_deleted_at_idx ON auth.oauth_clients USING btree (deleted_at);


--
-- Name: oauth_consents_active_client_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_consents_active_client_idx ON auth.oauth_consents USING btree (client_id) WHERE (revoked_at IS NULL);


--
-- Name: oauth_consents_active_user_client_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_consents_active_user_client_idx ON auth.oauth_consents USING btree (user_id, client_id) WHERE (revoked_at IS NULL);


--
-- Name: oauth_consents_user_order_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX oauth_consents_user_order_idx ON auth.oauth_consents USING btree (user_id, granted_at DESC);


--
-- Name: one_time_tokens_link_token_hash_hash_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX one_time_tokens_link_token_hash_hash_idx ON auth.one_time_tokens USING hash (link_token_hash);


--
-- Name: one_time_tokens_relates_to_hash_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX one_time_tokens_relates_to_hash_idx ON auth.one_time_tokens USING hash (relates_to);


--
-- Name: one_time_tokens_token_hash_hash_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX one_time_tokens_token_hash_hash_idx ON auth.one_time_tokens USING hash (token_hash);


--
-- Name: one_time_tokens_user_id_token_type_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX one_time_tokens_user_id_token_type_key ON auth.one_time_tokens USING btree (user_id, token_type);


--
-- Name: reauthentication_token_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX reauthentication_token_idx ON auth.users USING btree (reauthentication_token) WHERE ((reauthentication_token)::text !~ '^[0-9 ]*$'::text);


--
-- Name: recovery_token_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX recovery_token_idx ON auth.users USING btree (recovery_token) WHERE ((recovery_token)::text !~ '^[0-9 ]*$'::text);


--
-- Name: refresh_tokens_instance_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_instance_id_idx ON auth.refresh_tokens USING btree (instance_id);


--
-- Name: refresh_tokens_instance_id_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_instance_id_user_id_idx ON auth.refresh_tokens USING btree (instance_id, user_id);


--
-- Name: refresh_tokens_parent_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_parent_idx ON auth.refresh_tokens USING btree (parent);


--
-- Name: refresh_tokens_session_id_revoked_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_session_id_revoked_idx ON auth.refresh_tokens USING btree (session_id, revoked);


--
-- Name: refresh_tokens_updated_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX refresh_tokens_updated_at_idx ON auth.refresh_tokens USING btree (updated_at DESC);


--
-- Name: saml_providers_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX saml_providers_sso_provider_id_idx ON auth.saml_providers USING btree (sso_provider_id);


--
-- Name: saml_relay_states_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX saml_relay_states_created_at_idx ON auth.saml_relay_states USING btree (created_at DESC);


--
-- Name: saml_relay_states_for_email_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX saml_relay_states_for_email_idx ON auth.saml_relay_states USING btree (for_email);


--
-- Name: saml_relay_states_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX saml_relay_states_sso_provider_id_idx ON auth.saml_relay_states USING btree (sso_provider_id);


--
-- Name: scim_tokens_expires_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_tokens_expires_at_idx ON auth.scim_tokens USING btree (expires_at);


--
-- Name: scim_tokens_revoked_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_tokens_revoked_at_idx ON auth.scim_tokens USING btree (revoked_at);


--
-- Name: scim_tokens_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_tokens_sso_provider_id_idx ON auth.scim_tokens USING btree (sso_provider_id);


--
-- Name: scim_tokens_token_hash_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX scim_tokens_token_hash_key ON auth.scim_tokens USING btree (token_hash);


--
-- Name: scim_users_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_created_at_idx ON auth.scim_users USING btree (sso_provider_id, created_at, id) WHERE (deleted_at IS NULL);


--
-- Name: scim_users_deleted_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_deleted_at_idx ON auth.scim_users USING btree (deleted_at);


--
-- Name: scim_users_external_id_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX scim_users_external_id_key ON auth.scim_users USING btree (sso_provider_id, external_id) WHERE ((external_id IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: scim_users_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_id_idx ON auth.scim_users USING btree (sso_provider_id, id) WHERE (deleted_at IS NULL);


--
-- Name: scim_users_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_sso_provider_id_idx ON auth.scim_users USING btree (sso_provider_id);


--
-- Name: scim_users_updated_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_updated_at_idx ON auth.scim_users USING btree (sso_provider_id, updated_at, id) WHERE (deleted_at IS NULL);


--
-- Name: scim_users_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_user_id_idx ON auth.scim_users USING btree (user_id);


--
-- Name: scim_users_user_name_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX scim_users_user_name_idx ON auth.scim_users USING btree (sso_provider_id, user_name COLLATE "C", id) WHERE (deleted_at IS NULL);


--
-- Name: scim_users_user_name_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX scim_users_user_name_key ON auth.scim_users USING btree (sso_provider_id, user_name) WHERE (deleted_at IS NULL);


--
-- Name: sessions_not_after_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sessions_not_after_idx ON auth.sessions USING btree (not_after DESC);


--
-- Name: sessions_oauth_client_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sessions_oauth_client_id_idx ON auth.sessions USING btree (oauth_client_id);


--
-- Name: sessions_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sessions_user_id_idx ON auth.sessions USING btree (user_id);


--
-- Name: sso_domains_domain_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX sso_domains_domain_idx ON auth.sso_domains USING btree (lower(domain));


--
-- Name: sso_domains_sso_provider_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sso_domains_sso_provider_id_idx ON auth.sso_domains USING btree (sso_provider_id);


--
-- Name: sso_providers_resource_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX sso_providers_resource_id_idx ON auth.sso_providers USING btree (lower(resource_id));


--
-- Name: sso_providers_resource_id_pattern_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX sso_providers_resource_id_pattern_idx ON auth.sso_providers USING btree (resource_id text_pattern_ops);


--
-- Name: unique_phone_factor_per_user; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX unique_phone_factor_per_user ON auth.mfa_factors USING btree (user_id, phone);


--
-- Name: user_id_created_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX user_id_created_at_idx ON auth.sessions USING btree (user_id, created_at);


--
-- Name: users_email_partial_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX users_email_partial_key ON auth.users USING btree (email) WHERE (is_sso_user = false);


--
-- Name: INDEX users_email_partial_key; Type: COMMENT; Schema: auth; Owner: -
--

COMMENT ON INDEX auth.users_email_partial_key IS 'Auth: A partial unique index that applies only when is_sso_user is false';


--
-- Name: users_instance_id_email_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX users_instance_id_email_idx ON auth.users USING btree (instance_id, lower((email)::text));


--
-- Name: users_instance_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX users_instance_id_idx ON auth.users USING btree (instance_id);


--
-- Name: users_is_anonymous_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX users_is_anonymous_idx ON auth.users USING btree (is_anonymous);


--
-- Name: webauthn_challenges_expires_at_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX webauthn_challenges_expires_at_idx ON auth.webauthn_challenges USING btree (expires_at);


--
-- Name: webauthn_challenges_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX webauthn_challenges_user_id_idx ON auth.webauthn_challenges USING btree (user_id);


--
-- Name: webauthn_credentials_credential_id_key; Type: INDEX; Schema: auth; Owner: -
--

CREATE UNIQUE INDEX webauthn_credentials_credential_id_key ON auth.webauthn_credentials USING btree (credential_id);


--
-- Name: webauthn_credentials_user_id_idx; Type: INDEX; Schema: auth; Owner: -
--

CREATE INDEX webauthn_credentials_user_id_idx ON auth.webauthn_credentials USING btree (user_id);


--
-- Name: al_carry_forwards_to_year_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX al_carry_forwards_to_year_idx ON public.al_carry_forwards USING btree (to_year, employee_id);


--
-- Name: announcement_acknowledgements_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX announcement_acknowledgements_user_id_idx ON public.announcement_acknowledgements USING btree (user_id);


--
-- Name: app_access_app_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX app_access_app_id_idx ON public.app_access USING btree (app_id);


--
-- Name: app_roles_branch_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX app_roles_branch_name_unique ON public.app_roles USING btree (lower(TRIM(BOTH FROM name)), branch_id) WHERE ((work_location_id IS NULL) AND (branch_id IS NOT NULL));


--
-- Name: app_roles_global_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX app_roles_global_name_unique ON public.app_roles USING btree (lower(TRIM(BOTH FROM name))) WHERE ((branch_id IS NULL) AND (work_location_id IS NULL));


--
-- Name: app_roles_site_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX app_roles_site_name_unique ON public.app_roles USING btree (lower(TRIM(BOTH FROM name)), work_location_id) WHERE (work_location_id IS NOT NULL);


--
-- Name: app_usage_logs_app_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX app_usage_logs_app_id_idx ON public.app_usage_logs USING btree (app_id);


--
-- Name: approval_flow_assignments_module_priority_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX approval_flow_assignments_module_priority_key ON public.approval_flow_assignments USING btree (module, priority);


--
-- Name: approval_instances_module_request_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX approval_instances_module_request_id_key ON public.approval_instances USING btree (module, request_id);


--
-- Name: attendance_records_deleted_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX attendance_records_deleted_at_idx ON public.attendance_records USING btree (deleted_at);


--
-- Name: attendance_records_employee_id_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX attendance_records_employee_id_date_idx ON public.attendance_records USING btree (employee_id, date);


--
-- Name: attendance_records_work_location_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX attendance_records_work_location_id_idx ON public.attendance_records USING btree (work_location_id);


--
-- Name: audit_logs_module_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_module_created_at_idx ON public.audit_logs USING btree (module, created_at);


--
-- Name: benefit_enrollments_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX benefit_enrollments_employee_id_idx ON public.benefit_enrollments USING btree (employee_id);


--
-- Name: benefit_enrollments_plan_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX benefit_enrollments_plan_id_idx ON public.benefit_enrollments USING btree (plan_id);


--
-- Name: candidates_job_posting_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX candidates_job_posting_id_idx ON public.candidates USING btree (job_posting_id);


--
-- Name: disciplinary_records_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX disciplinary_records_employee_id_idx ON public.disciplinary_records USING btree (employee_id);


--
-- Name: employee_attendance_location_presence_updated_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX employee_attendance_location_presence_updated_at_idx ON public.employee_attendance_location_presence USING btree (updated_at);


--
-- Name: employees_biometric_user_id_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX employees_biometric_user_id_unique ON public.employees USING btree (biometric_user_id) WHERE (biometric_user_id IS NOT NULL);


--
-- Name: employees_branch_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX employees_branch_id_idx ON public.employees USING btree (branch_id);


--
-- Name: employees_deleted_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX employees_deleted_at_idx ON public.employees USING btree (deleted_at);


--
-- Name: employees_email_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX employees_email_unique_idx ON public.employees USING btree (lower(TRIM(BOTH FROM email))) WHERE ((email IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: employees_phone_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX employees_phone_unique_idx ON public.employees USING btree (public.normalize_phone(phone)) WHERE ((deleted_at IS NULL) AND (public.normalize_phone(phone) IS NOT NULL));


--
-- Name: employees_reports_to_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX employees_reports_to_idx ON public.employees USING btree (reports_to);


--
-- Name: employees_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX employees_status_idx ON public.employees USING btree (status);


--
-- Name: employees_telegram_chat_id_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX employees_telegram_chat_id_unique_idx ON public.employees USING btree (telegram_chat_id) WHERE ((telegram_chat_id IS NOT NULL) AND (deleted_at IS NULL));


--
-- Name: employees_telegram_username_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX employees_telegram_username_idx ON public.employees USING btree (lower(telegram_username)) WHERE (deleted_at IS NULL);


--
-- Name: expense_records_branch_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX expense_records_branch_id_idx ON public.expense_records USING btree (branch_id);


--
-- Name: idx_announcements_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_announcements_updated_at ON public.announcements USING btree (updated_at DESC);


--
-- Name: idx_app_cache_expires_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_app_cache_expires_at ON public.app_cache USING btree (expires_at);


--
-- Name: idx_app_cache_tag_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_app_cache_tag_expires ON public.app_cache USING btree (tag, expires_at);


--
-- Name: idx_app_roles_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_app_roles_branch_id ON public.app_roles USING btree (branch_id);


--
-- Name: idx_app_roles_work_location_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_app_roles_work_location_id ON public.app_roles USING btree (work_location_id);


--
-- Name: idx_attendance_early_checkout; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_attendance_early_checkout ON public.attendance_records USING btree (date) WHERE ((is_early_checkout = true) AND (deleted_at IS NULL));


--
-- Name: idx_attendance_late; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_attendance_late ON public.attendance_records USING btree (date) WHERE ((is_late = true) AND (deleted_at IS NULL));


--
-- Name: idx_attendance_records_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_attendance_records_updated_at ON public.attendance_records USING btree (updated_at DESC);


--
-- Name: idx_attendance_schedule_overrides_shift_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_attendance_schedule_overrides_shift_id ON public.attendance_schedule_overrides USING btree (shift_id);


--
-- Name: idx_auth_tokens_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_auth_tokens_user_id ON public.auth_tokens USING btree (user_id);


--
-- Name: idx_biometric_device_commands_device; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_biometric_device_commands_device ON public.biometric_device_commands USING btree (device_serial, status);


--
-- Name: idx_biometric_raw_logs_user_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_biometric_raw_logs_user_time ON public.biometric_raw_logs USING btree (biometric_user_id, punch_time);


--
-- Name: idx_branch_finance_policies_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_branch_finance_policies_branch_id ON public.branch_finance_policies USING btree (branch_id);


--
-- Name: idx_branch_payroll_policies_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_branch_payroll_policies_branch_id ON public.branch_payroll_policies USING btree (branch_id);


--
-- Name: idx_branches_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_branches_updated_at ON public.branches USING btree (updated_at DESC);


--
-- Name: idx_candidate_approvals_candidate; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_candidate_approvals_candidate ON public.candidate_approvals USING btree (candidate_id);


--
-- Name: idx_candidate_approvals_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_candidate_approvals_deleted_at ON public.candidate_approvals USING btree (deleted_at);


--
-- Name: idx_candidate_approvals_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_candidate_approvals_status ON public.candidate_approvals USING btree (status);


--
-- Name: idx_candidate_apps_candidate_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_candidate_apps_candidate_id ON public.candidate_applications USING btree (candidate_id);


--
-- Name: idx_candidate_apps_job_posting_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_candidate_apps_job_posting_id ON public.candidate_applications USING btree (job_posting_id);


--
-- Name: idx_candidates_assigned_recruiter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_candidates_assigned_recruiter ON public.candidates USING btree (assigned_recruiter_id);


--
-- Name: idx_candidates_candidate_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_candidates_candidate_code ON public.candidates USING btree (candidate_code);


--
-- Name: idx_complaints_suggestions_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_suggestions_branch_id ON public.complaints_suggestions USING btree (branch_id);


--
-- Name: idx_complaints_suggestions_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_suggestions_employee_id ON public.complaints_suggestions USING btree (employee_id);


--
-- Name: idx_complaints_suggestions_entry_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_suggestions_entry_date ON public.complaints_suggestions USING btree (entry_date DESC);


--
-- Name: idx_complaints_suggestions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_suggestions_status ON public.complaints_suggestions USING btree (status);


--
-- Name: idx_complaints_suggestions_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_complaints_suggestions_type ON public.complaints_suggestions USING btree (type);


--
-- Name: idx_contract_types_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contract_types_branch_id ON public.contract_types USING btree (branch_id);


--
-- Name: idx_contract_types_sort_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contract_types_sort_order ON public.contract_types USING btree (sort_order);


--
-- Name: idx_contract_types_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contract_types_status ON public.contract_types USING btree (status);


--
-- Name: idx_contract_types_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_contract_types_updated_at ON public.contract_types USING btree (updated_at DESC);


--
-- Name: idx_departments_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_departments_branch_id ON public.departments USING btree (branch_id);


--
-- Name: idx_departments_parent_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_departments_parent_id ON public.departments USING btree (parent_department_id);


--
-- Name: idx_departments_sort_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_departments_sort_order ON public.departments USING btree (sort_order);


--
-- Name: idx_departments_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_departments_status ON public.departments USING btree (status);


--
-- Name: idx_departments_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_departments_updated_at ON public.departments USING btree (updated_at DESC);


--
-- Name: idx_disciplinary_records_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_disciplinary_records_branch_id ON public.disciplinary_records USING btree (branch_id);


--
-- Name: idx_disciplinary_records_employee_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_disciplinary_records_employee_date ON public.disciplinary_records USING btree (employee_id, incident_date DESC);


--
-- Name: idx_disciplinary_records_warning_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_disciplinary_records_warning_date ON public.disciplinary_records USING btree (warning_date);


--
-- Name: idx_disciplinary_records_warning_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_disciplinary_records_warning_type ON public.disciplinary_records USING btree (warning_type);


--
-- Name: idx_divisions_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_divisions_branch_id ON public.divisions USING btree (branch_id);


--
-- Name: idx_divisions_sort_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_divisions_sort_order ON public.divisions USING btree (sort_order);


--
-- Name: idx_divisions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_divisions_status ON public.divisions USING btree (status);


--
-- Name: idx_document_folders_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_folders_branch_id ON public.document_folders USING btree (branch_id);


--
-- Name: idx_email_otps_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_otps_email ON public.email_otps USING btree (email);


--
-- Name: idx_email_otps_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_email_otps_expires ON public.email_otps USING btree (expires_at);


--
-- Name: idx_employee_exits_blacklisted; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_exits_blacklisted ON public.employee_exits USING btree (is_blacklisted) WHERE (is_blacklisted = true);


--
-- Name: idx_employee_exits_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_exits_employee_id ON public.employee_exits USING btree (employee_id);


--
-- Name: idx_employee_exits_exit_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_exits_exit_type ON public.employee_exits USING btree (exit_type);


--
-- Name: idx_employee_exits_last_working_day; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_exits_last_working_day ON public.employee_exits USING btree (last_working_day DESC);


--
-- Name: idx_employee_levels_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_levels_branch_id ON public.employee_levels USING btree (branch_id);


--
-- Name: idx_employee_levels_sort_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_levels_sort_order ON public.employee_levels USING btree (sort_order);


--
-- Name: idx_employee_levels_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_levels_status ON public.employee_levels USING btree (status);


--
-- Name: idx_employee_movements_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_movements_branch_id ON public.employee_movements USING btree (branch_id);


--
-- Name: idx_employee_movements_due; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_movements_due ON public.employee_movements USING btree (application_status, effective_date);


--
-- Name: idx_employee_movements_effective_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_movements_effective_date ON public.employee_movements USING btree (effective_date);


--
-- Name: idx_employee_movements_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_movements_employee_id ON public.employee_movements USING btree (employee_id);


--
-- Name: idx_employee_movements_movement_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_movements_movement_type ON public.employee_movements USING btree (movement_type);


--
-- Name: idx_employee_types_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_types_branch_id ON public.employee_types USING btree (branch_id);


--
-- Name: idx_employee_types_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_types_deleted_at ON public.employee_types USING btree (deleted_at);


--
-- Name: idx_employee_types_sort_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_types_sort_order ON public.employee_types USING btree (sort_order);


--
-- Name: idx_employee_types_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_types_status ON public.employee_types USING btree (status);


--
-- Name: idx_employee_types_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employee_types_updated_at ON public.employee_types USING btree (updated_at DESC);


--
-- Name: idx_employees_asset_bookings; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_asset_bookings ON public.employees USING gin (asset_bookings);


--
-- Name: idx_employees_biometric_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_biometric_user_id ON public.employees USING btree (biometric_user_id);


--
-- Name: idx_employees_code_bu; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_code_bu ON public.employees USING btree (code_bu);


--
-- Name: idx_employees_employee_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_employee_code ON public.employees USING btree (employee_code);


--
-- Name: idx_employees_employee_level; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_employee_level ON public.employees USING btree (employee_level);


--
-- Name: idx_employees_kh_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_kh_name ON public.employees USING btree (kh_name);


--
-- Name: idx_employees_national_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_national_id ON public.employees USING btree (national_id_number);


--
-- Name: idx_employees_nssf_number; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_nssf_number ON public.employees USING btree (nssf_number);


--
-- Name: idx_employees_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_employees_updated_at ON public.employees USING btree (updated_at DESC);


--
-- Name: idx_hiring_requests_assigned_recruiter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hiring_requests_assigned_recruiter ON public.hiring_requests USING btree (assigned_recruiter_id);


--
-- Name: idx_hiring_requests_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hiring_requests_branch_id ON public.hiring_requests USING btree (branch_id);


--
-- Name: idx_hiring_requests_contract_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hiring_requests_contract_type ON public.hiring_requests USING btree (contract_type);


--
-- Name: idx_hiring_requests_employee_level; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hiring_requests_employee_level ON public.hiring_requests USING btree (employee_level);


--
-- Name: idx_hiring_requests_position_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hiring_requests_position_type ON public.hiring_requests USING btree (position_type);


--
-- Name: idx_hiring_requests_requisition_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hiring_requests_requisition_id ON public.hiring_requests USING btree (requisition_id);


--
-- Name: idx_hiring_requests_site; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hiring_requests_site ON public.hiring_requests USING btree (site);


--
-- Name: idx_hiring_requests_stage_entered_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hiring_requests_stage_entered_at ON public.hiring_requests USING btree (stage_entered_at);


--
-- Name: idx_hiring_requests_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hiring_requests_status ON public.hiring_requests USING btree (status);


--
-- Name: idx_holidays_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_holidays_branch_id ON public.holidays USING btree (branch_id);


--
-- Name: idx_holidays_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_holidays_date ON public.holidays USING btree (date);


--
-- Name: idx_holidays_date_branch; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_holidays_date_branch ON public.holidays USING btree (date, branch_id) WHERE (deleted_at IS NULL);


--
-- Name: idx_holidays_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_holidays_updated_at ON public.holidays USING btree (updated_at DESC);


--
-- Name: idx_holidays_year; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_holidays_year ON public.holidays USING btree (year);


--
-- Name: idx_it_tickets_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_it_tickets_branch_id ON public.it_tickets USING btree (branch_id);


--
-- Name: idx_job_description_templates_title_dept; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_job_description_templates_title_dept ON public.job_description_templates USING btree (title, department);


--
-- Name: idx_job_statuses_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_job_statuses_updated_at ON public.job_statuses USING btree (updated_at DESC);


--
-- Name: idx_leave_requests_employee_dates; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leave_requests_employee_dates ON public.leave_requests USING btree (employee_id, start_date, end_date) WHERE (deleted_at IS NULL);


--
-- Name: idx_leave_requests_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leave_requests_status ON public.leave_requests USING btree (status) WHERE (deleted_at IS NULL);


--
-- Name: idx_leave_requests_status_dates; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leave_requests_status_dates ON public.leave_requests USING btree (status, start_date DESC) WHERE (deleted_at IS NULL);


--
-- Name: idx_leave_requests_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leave_requests_updated_at ON public.leave_requests USING btree (updated_at DESC);


--
-- Name: idx_leave_types_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leave_types_active ON public.leave_types USING btree (is_active) WHERE (is_active = true);


--
-- Name: idx_leave_types_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_leave_types_updated_at ON public.leave_types USING btree (updated_at DESC);


--
-- Name: idx_meeting_rooms_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_meeting_rooms_branch_id ON public.meeting_rooms USING btree (branch_id);


--
-- Name: idx_missions_assigned_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_assigned_by ON public.missions USING btree (assigned_by);


--
-- Name: idx_missions_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_branch_id ON public.missions USING btree (branch_id);


--
-- Name: idx_missions_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_employee_id ON public.missions USING btree (employee_id);


--
-- Name: idx_missions_from_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_from_date ON public.missions USING btree (from_date);


--
-- Name: idx_missions_group_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_group_id ON public.missions USING btree (mission_group_id);


--
-- Name: idx_missions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_status ON public.missions USING btree (status);


--
-- Name: idx_missions_to_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_missions_to_date ON public.missions USING btree (to_date);


--
-- Name: idx_notifications_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_updated_at ON public.notifications USING btree (updated_at DESC);


--
-- Name: idx_notifications_user_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user_updated ON public.notifications USING btree (recipient_user_id, updated_at DESC);


--
-- Name: idx_offer_letters_candidate_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_offer_letters_candidate_id ON public.offer_letters USING btree (candidate_id);


--
-- Name: idx_offer_letters_deleted_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_offer_letters_deleted_at ON public.offer_letters USING btree (deleted_at);


--
-- Name: idx_offer_letters_hiring_request; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_offer_letters_hiring_request ON public.offer_letters USING btree (hiring_request_id);


--
-- Name: idx_offer_letters_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_offer_letters_status ON public.offer_letters USING btree (status);


--
-- Name: idx_overtime_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_overtime_branch_id ON public.overtime_records USING btree (branch_id);


--
-- Name: idx_overtime_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_overtime_employee_id ON public.overtime_records USING btree (employee_id);


--
-- Name: idx_overtime_from_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_overtime_from_date ON public.overtime_records USING btree (from_date);


--
-- Name: idx_password_reset_requests_token_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_password_reset_requests_token_hash ON public.password_reset_requests USING btree (reset_token_hash) WHERE (reset_token_hash IS NOT NULL);


--
-- Name: idx_payroll_records_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_records_branch_id ON public.payroll_records USING btree (branch_id);


--
-- Name: idx_payroll_runs_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_runs_branch_id ON public.payroll_runs USING btree (branch_id);


--
-- Name: idx_positions_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_positions_branch_id ON public.positions USING btree (branch_id);


--
-- Name: idx_positions_sort_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_positions_sort_order ON public.positions USING btree (sort_order);


--
-- Name: idx_positions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_positions_status ON public.positions USING btree (status);


--
-- Name: idx_positions_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_positions_updated_at ON public.positions USING btree (updated_at DESC);


--
-- Name: idx_rate_limits_key_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rate_limits_key_created ON public.rate_limits USING btree (key, created_at DESC);


--
-- Name: idx_role_permissions_role_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_role_permissions_role_id ON public.role_permissions USING btree (role_id);


--
-- Name: idx_room_booking_idempotency_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_room_booking_idempotency_created_at ON public.room_booking_idempotency USING btree (created_at);


--
-- Name: idx_shift_assignments_employee_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_shift_assignments_employee_status ON public.shift_assignments USING btree (employee_id, status) WHERE (deleted_at IS NULL);


--
-- Name: idx_sta_active_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sta_active_employee ON public.schedule_template_assignments USING btree (employee_id) WHERE ((is_active = true) AND (deleted_at IS NULL));


--
-- Name: idx_sta_active_template; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sta_active_template ON public.schedule_template_assignments USING btree (template_id) WHERE ((is_active = true) AND (deleted_at IS NULL));


--
-- Name: idx_sta_employee_effective_period; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sta_employee_effective_period ON public.schedule_template_assignments USING btree (employee_id, effective_from, effective_to) WHERE (deleted_at IS NULL);


--
-- Name: idx_sta_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sta_employee_id ON public.schedule_template_assignments USING btree (employee_id);


--
-- Name: idx_sta_template_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sta_template_id ON public.schedule_template_assignments USING btree (template_id);


--
-- Name: idx_time_requests_approver_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_time_requests_approver_id ON public.time_requests USING btree (approver_id);


--
-- Name: idx_time_requests_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_time_requests_branch_id ON public.time_requests USING btree (branch_id);


--
-- Name: idx_time_requests_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_time_requests_date ON public.time_requests USING btree (date);


--
-- Name: idx_time_requests_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_time_requests_employee_id ON public.time_requests USING btree (employee_id);


--
-- Name: idx_time_requests_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_time_requests_status ON public.time_requests USING btree (status);


--
-- Name: idx_training_courses_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_training_courses_branch_id ON public.training_courses USING btree (branch_id);


--
-- Name: idx_training_courses_scheduled_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_training_courses_scheduled_date ON public.training_courses USING btree (scheduled_date);


--
-- Name: idx_ura_active_user_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ura_active_user_lookup ON public.user_role_assignments USING btree (user_id) WHERE (deleted_at IS NULL);


--
-- Name: idx_user_sessions_expires_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_sessions_expires_at ON public.user_sessions USING btree (expires_at);


--
-- Name: idx_user_sessions_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_sessions_user_id ON public.user_sessions USING btree (user_id);


--
-- Name: idx_working_outside_assigned_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_working_outside_assigned_by ON public.working_outside USING btree (assigned_by);


--
-- Name: idx_working_outside_branch_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_working_outside_branch_id ON public.working_outside USING btree (branch_id);


--
-- Name: idx_working_outside_employee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_working_outside_employee_id ON public.working_outside USING btree (employee_id);


--
-- Name: idx_working_outside_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_working_outside_status ON public.working_outside USING btree (status);


--
-- Name: idx_working_outside_work_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_working_outside_work_date ON public.working_outside USING btree (work_date);


--
-- Name: idx_working_outside_work_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_working_outside_work_status ON public.working_outside USING btree (work_status);


--
-- Name: interviews_candidate_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX interviews_candidate_id_idx ON public.interviews USING btree (candidate_id);


--
-- Name: it_asset_assignments_asset_id_assigned_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX it_asset_assignments_asset_id_assigned_at_idx ON public.it_asset_assignments USING btree (asset_id, assigned_at);


--
-- Name: it_asset_assignments_employee_id_returned_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX it_asset_assignments_employee_id_returned_at_idx ON public.it_asset_assignments USING btree (employee_id, returned_at);


--
-- Name: it_asset_assignments_one_open_per_asset; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX it_asset_assignments_one_open_per_asset ON public.it_asset_assignments USING btree (asset_id) WHERE ((returned_at IS NULL) AND (NOT assignment_deleted));


--
-- Name: it_asset_categories_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX it_asset_categories_name_unique ON public.it_asset_categories USING btree (lower(TRIM(BOTH FROM name)));


--
-- Name: it_asset_categories_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX it_asset_categories_type_idx ON public.it_asset_categories USING btree (type_id);


--
-- Name: it_asset_conditions_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX it_asset_conditions_name_unique ON public.it_asset_conditions USING btree (lower(TRIM(BOTH FROM name)));


--
-- Name: it_asset_purposes_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX it_asset_purposes_name_unique ON public.it_asset_purposes USING btree (lower(TRIM(BOTH FROM name)));


--
-- Name: it_asset_requests_branch_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX it_asset_requests_branch_id_idx ON public.it_asset_requests USING btree (branch_id);


--
-- Name: it_asset_requests_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX it_asset_requests_employee_id_idx ON public.it_asset_requests USING btree (employee_id);


--
-- Name: it_asset_statuses_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX it_asset_statuses_name_unique ON public.it_asset_statuses USING btree (lower((name)::text));


--
-- Name: it_asset_statuses_system_state_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX it_asset_statuses_system_state_unique ON public.it_asset_statuses USING btree (system_state) WHERE is_system;


--
-- Name: it_asset_suppliers_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX it_asset_suppliers_name_unique ON public.it_asset_suppliers USING btree (lower(TRIM(BOTH FROM name)));


--
-- Name: it_asset_types_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX it_asset_types_name_unique ON public.it_asset_types USING btree (lower(TRIM(BOTH FROM name)));


--
-- Name: it_assets_asset_status_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX it_assets_asset_status_id_idx ON public.it_assets USING btree (asset_status_id);


--
-- Name: it_assets_branch_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX it_assets_branch_id_idx ON public.it_assets USING btree (branch_id);


--
-- Name: it_assets_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX it_assets_employee_id_idx ON public.it_assets USING btree (employee_id);


--
-- Name: job_postings_branch_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX job_postings_branch_id_idx ON public.job_postings USING btree (branch_id);


--
-- Name: leave_decision_events_request_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX leave_decision_events_request_idx ON public.leave_decision_events USING btree (leave_request_id, created_at, id);


--
-- Name: leave_requests_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX leave_requests_employee_id_idx ON public.leave_requests USING btree (employee_id);


--
-- Name: notifications_recipient_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX notifications_recipient_user_id_idx ON public.notifications USING btree (recipient_user_id);


--
-- Name: offboarding_tasks_offboarding_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX offboarding_tasks_offboarding_id_idx ON public.offboarding_tasks USING btree (offboarding_id);


--
-- Name: onboarding_checklist_tasks_onboarding_request_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX onboarding_checklist_tasks_onboarding_request_id_idx ON public.onboarding_checklist_tasks USING btree (onboarding_request_id);


--
-- Name: onboarding_documents_deleted_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX onboarding_documents_deleted_at_idx ON public.onboarding_documents USING btree (deleted_at);


--
-- Name: onboarding_documents_onboarding_request_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX onboarding_documents_onboarding_request_id_idx ON public.onboarding_documents USING btree (onboarding_request_id);


--
-- Name: onboarding_requests_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX onboarding_requests_employee_id_idx ON public.onboarding_requests USING btree (employee_id);


--
-- Name: password_reset_requests_email_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX password_reset_requests_email_idx ON public.password_reset_requests USING btree (email);


--
-- Name: password_reset_requests_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX password_reset_requests_status_idx ON public.password_reset_requests USING btree (status);


--
-- Name: payroll_approvals_run_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payroll_approvals_run_id_idx ON public.payroll_approvals USING btree (run_id);


--
-- Name: payroll_records_employee_id_month_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payroll_records_employee_id_month_idx ON public.payroll_records USING btree (employee_id, month);


--
-- Name: performance_goals_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX performance_goals_employee_id_idx ON public.performance_goals USING btree (employee_id);


--
-- Name: performance_reviews_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX performance_reviews_employee_id_idx ON public.performance_reviews USING btree (employee_id);


--
-- Name: shift_assignments_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX shift_assignments_employee_id_idx ON public.shift_assignments USING btree (employee_id);


--
-- Name: shift_assignments_shift_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX shift_assignments_shift_id_idx ON public.shift_assignments USING btree (shift_id);


--
-- Name: task_activities_task_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX task_activities_task_id_idx ON public.task_activities USING btree (task_id, created_at DESC);


--
-- Name: tasks_assigned_to_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tasks_assigned_to_idx ON public.tasks USING btree (assigned_to);


--
-- Name: tasks_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tasks_status_idx ON public.tasks USING btree (status);


--
-- Name: telegram_attendance_alerts_sent_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX telegram_attendance_alerts_sent_at_idx ON public.telegram_attendance_alerts USING btree (sent_at);


--
-- Name: telegram_attendance_alerts_telegram_message_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX telegram_attendance_alerts_telegram_message_id_idx ON public.telegram_attendance_alerts USING btree (telegram_message_id) WHERE (telegram_message_id IS NOT NULL);


--
-- Name: telegram_employee_link_tokens_employee_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX telegram_employee_link_tokens_employee_idx ON public.telegram_employee_link_tokens USING btree (employee_id, created_at DESC);


--
-- Name: telegram_reminder_deliveries_employee_scheduled_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX telegram_reminder_deliveries_employee_scheduled_idx ON public.telegram_reminder_deliveries USING btree (employee_id, scheduled_at);


--
-- Name: terminal_device_identifications_employee_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX terminal_device_identifications_employee_status_idx ON public.terminal_device_identifications USING btree (employee_id, status);


--
-- Name: terminal_device_identifications_status_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX terminal_device_identifications_status_created_idx ON public.terminal_device_identifications USING btree (status, created_at DESC);


--
-- Name: tool_assignments_tool_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tool_assignments_tool_id_idx ON public.tool_assignments USING btree (tool_id);


--
-- Name: tool_usages_tool_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tool_usages_tool_id_idx ON public.tool_usages USING btree (tool_id);


--
-- Name: training_enrollments_course_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX training_enrollments_course_id_idx ON public.training_enrollments USING btree (course_id);


--
-- Name: training_enrollments_employee_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX training_enrollments_employee_id_idx ON public.training_enrollments USING btree (employee_id);


--
-- Name: uniq_open_active_template_per_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uniq_open_active_template_per_employee ON public.schedule_template_assignments USING btree (employee_id) WHERE ((is_active = true) AND (deleted_at IS NULL) AND (effective_to IS NULL));


--
-- Name: uq_template_employee_period; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_template_employee_period ON public.schedule_template_assignments USING btree (template_id, employee_id, effective_from);


--
-- Name: user_role_assignments_email_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX user_role_assignments_email_unique_idx ON public.user_role_assignments USING btree (lower(TRIM(BOTH FROM email))) WHERE (deleted_at IS NULL);


--
-- Name: user_role_assignments_role_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_role_assignments_role_id_idx ON public.user_role_assignments USING btree (role_id);


--
-- Name: work_locations_branch_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX work_locations_branch_id_idx ON public.work_locations USING btree (branch_id);


--
-- Name: work_logs_employee_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX work_logs_employee_date_idx ON public.work_logs USING btree (employee_id, log_date);


--
-- Name: announcements delete_announcement_notifications_after_delete; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER delete_announcement_notifications_after_delete AFTER DELETE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.delete_announcement_notifications();


--
-- Name: announcements trg_announcements_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_announcements_updated_at BEFORE UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: attendance_records trg_attendance_records_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_attendance_records_updated_at BEFORE UPDATE ON public.attendance_records FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: branches trg_branch_soft_delete_cascade; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_branch_soft_delete_cascade AFTER UPDATE OF deleted_at ON public.branches FOR EACH ROW EXECUTE FUNCTION public.handle_branch_soft_delete_cascade();


--
-- Name: branches trg_branches_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_branches_updated_at BEFORE UPDATE ON public.branches FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: contract_types trg_contract_types_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_contract_types_updated_at BEFORE UPDATE ON public.contract_types FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: departments trg_departments_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_departments_updated_at BEFORE UPDATE ON public.departments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: employee_types trg_employee_types_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_employee_types_updated_at BEFORE UPDATE ON public.employee_types FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: employees trg_employees_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_employees_updated_at BEFORE UPDATE ON public.employees FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: leave_requests trg_enforce_leave_approval; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_enforce_leave_approval BEFORE UPDATE ON public.leave_requests FOR EACH ROW EXECUTE FUNCTION public.enforce_leave_approval_permission();


--
-- Name: candidates trg_generate_candidate_code; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_generate_candidate_code BEFORE INSERT ON public.candidates FOR EACH ROW EXECUTE FUNCTION public.generate_candidate_code();


--
-- Name: hiring_requests trg_generate_hiring_requisition_id; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_generate_hiring_requisition_id BEFORE INSERT ON public.hiring_requests FOR EACH ROW EXECUTE FUNCTION public.generate_hiring_requisition_id();


--
-- Name: holidays trg_holidays_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_holidays_updated_at BEFORE UPDATE ON public.holidays FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: job_statuses trg_job_statuses_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_job_statuses_updated_at BEFORE UPDATE ON public.job_statuses FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: leave_requests trg_leave_requests_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_leave_requests_updated_at BEFORE UPDATE ON public.leave_requests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: leave_types trg_leave_types_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_leave_types_updated_at BEFORE UPDATE ON public.leave_types FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: notifications trg_notifications_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notifications_updated_at BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: positions trg_positions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_positions_updated_at BEFORE UPDATE ON public.positions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: tasks trg_task_activity; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_task_activity AFTER INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.tasks_log_activity();


--
-- Name: it_assets validate_asset_master_references; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER validate_asset_master_references BEFORE INSERT OR UPDATE ON public.it_assets FOR EACH ROW EXECUTE FUNCTION public.validate_asset_master_references();


--
-- Name: identities identities_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.identities
    ADD CONSTRAINT identities_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: mfa_amr_claims mfa_amr_claims_session_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_amr_claims
    ADD CONSTRAINT mfa_amr_claims_session_id_fkey FOREIGN KEY (session_id) REFERENCES auth.sessions(id) ON DELETE CASCADE;


--
-- Name: mfa_challenges mfa_challenges_auth_factor_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_challenges
    ADD CONSTRAINT mfa_challenges_auth_factor_id_fkey FOREIGN KEY (factor_id) REFERENCES auth.mfa_factors(id) ON DELETE CASCADE;


--
-- Name: mfa_factors mfa_factors_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_factors
    ADD CONSTRAINT mfa_factors_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_mfa_factor_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_mfa_factor_id_fkey FOREIGN KEY (mfa_factor_id) REFERENCES auth.mfa_factors(id) ON DELETE CASCADE;


--
-- Name: mfa_recovery_code_sets mfa_recovery_code_sets_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_code_sets
    ADD CONSTRAINT mfa_recovery_code_sets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: mfa_recovery_codes mfa_recovery_codes_mfa_recovery_code_set_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.mfa_recovery_codes
    ADD CONSTRAINT mfa_recovery_codes_mfa_recovery_code_set_id_fkey FOREIGN KEY (mfa_recovery_code_set_id) REFERENCES auth.mfa_recovery_code_sets(id) ON DELETE CASCADE;


--
-- Name: oauth_authorizations oauth_authorizations_client_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_client_id_fkey FOREIGN KEY (client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE;


--
-- Name: oauth_authorizations oauth_authorizations_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_authorizations
    ADD CONSTRAINT oauth_authorizations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: oauth_consents oauth_consents_client_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_consents
    ADD CONSTRAINT oauth_consents_client_id_fkey FOREIGN KEY (client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE;


--
-- Name: oauth_consents oauth_consents_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.oauth_consents
    ADD CONSTRAINT oauth_consents_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: one_time_tokens one_time_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.one_time_tokens
    ADD CONSTRAINT one_time_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: refresh_tokens refresh_tokens_session_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.refresh_tokens
    ADD CONSTRAINT refresh_tokens_session_id_fkey FOREIGN KEY (session_id) REFERENCES auth.sessions(id) ON DELETE CASCADE;


--
-- Name: saml_providers saml_providers_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_providers
    ADD CONSTRAINT saml_providers_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: saml_relay_states saml_relay_states_flow_state_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_relay_states
    ADD CONSTRAINT saml_relay_states_flow_state_id_fkey FOREIGN KEY (flow_state_id) REFERENCES auth.flow_state(id) ON DELETE CASCADE;


--
-- Name: saml_relay_states saml_relay_states_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.saml_relay_states
    ADD CONSTRAINT saml_relay_states_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: scim_tokens scim_tokens_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_tokens
    ADD CONSTRAINT scim_tokens_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: scim_users scim_users_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_users
    ADD CONSTRAINT scim_users_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: scim_users scim_users_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.scim_users
    ADD CONSTRAINT scim_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: sessions sessions_oauth_client_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_oauth_client_id_fkey FOREIGN KEY (oauth_client_id) REFERENCES auth.oauth_clients(id) ON DELETE CASCADE;


--
-- Name: sessions sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sessions
    ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: sso_domains sso_domains_sso_provider_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.sso_domains
    ADD CONSTRAINT sso_domains_sso_provider_id_fkey FOREIGN KEY (sso_provider_id) REFERENCES auth.sso_providers(id) ON DELETE CASCADE;


--
-- Name: webauthn_challenges webauthn_challenges_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.webauthn_challenges
    ADD CONSTRAINT webauthn_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: webauthn_credentials webauthn_credentials_user_id_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: -
--

ALTER TABLE ONLY auth.webauthn_credentials
    ADD CONSTRAINT webauthn_credentials_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: al_carry_forwards al_carry_forwards_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.al_carry_forwards
    ADD CONSTRAINT al_carry_forwards_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: announcement_acknowledgements announcement_acknowledgements_announcement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcement_acknowledgements
    ADD CONSTRAINT announcement_acknowledgements_announcement_id_fkey FOREIGN KEY (announcement_id) REFERENCES public.announcements(id) ON DELETE CASCADE;


--
-- Name: announcements announcements_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.announcements
    ADD CONSTRAINT announcements_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: app_access app_access_app_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_access
    ADD CONSTRAINT app_access_app_id_fkey FOREIGN KEY (app_id) REFERENCES public.unity_apps(id) ON DELETE CASCADE;


--
-- Name: app_access app_access_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_access
    ADD CONSTRAINT app_access_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: app_roles app_roles_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_roles
    ADD CONSTRAINT app_roles_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: app_roles app_roles_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_roles
    ADD CONSTRAINT app_roles_work_location_id_fkey FOREIGN KEY (work_location_id) REFERENCES public.work_locations(id) ON DELETE CASCADE;


--
-- Name: app_usage_logs app_usage_logs_app_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_usage_logs
    ADD CONSTRAINT app_usage_logs_app_id_fkey FOREIGN KEY (app_id) REFERENCES public.unity_apps(id) ON DELETE CASCADE;


--
-- Name: app_usage_logs app_usage_logs_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_usage_logs
    ADD CONSTRAINT app_usage_logs_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: approval_flow_assignments approval_flow_assignments_flow_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_flow_assignments
    ADD CONSTRAINT approval_flow_assignments_flow_id_fkey FOREIGN KEY (flow_id) REFERENCES public.approval_flows(id) ON DELETE RESTRICT;


--
-- Name: approval_instances approval_instances_flow_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.approval_instances
    ADD CONSTRAINT approval_instances_flow_id_fkey FOREIGN KEY (flow_id) REFERENCES public.approval_flows(id) ON DELETE RESTRICT;


--
-- Name: attendance_geofence_days attendance_geofence_days_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_geofence_days
    ADD CONSTRAINT attendance_geofence_days_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: attendance_records attendance_records_clock_in_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_clock_in_branch_id_fkey FOREIGN KEY (clock_in_branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: attendance_records attendance_records_clock_out_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_clock_out_branch_id_fkey FOREIGN KEY (clock_out_branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: attendance_records attendance_records_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: attendance_records attendance_records_shift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES public.shifts(id) ON DELETE SET NULL;


--
-- Name: attendance_records attendance_records_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_records
    ADD CONSTRAINT attendance_records_work_location_id_fkey FOREIGN KEY (work_location_id) REFERENCES public.work_locations(id) ON DELETE SET NULL;


--
-- Name: attendance_schedule_overrides attendance_schedule_overrides_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_schedule_overrides
    ADD CONSTRAINT attendance_schedule_overrides_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: attendance_schedule_overrides attendance_schedule_overrides_shift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_schedule_overrides
    ADD CONSTRAINT attendance_schedule_overrides_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES public.shifts(id) ON DELETE CASCADE;


--
-- Name: audit_logs audit_logs_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: auth_tokens auth_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auth_tokens
    ADD CONSTRAINT auth_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: benefit_enrollments benefit_enrollments_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.benefit_enrollments
    ADD CONSTRAINT benefit_enrollments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: benefit_enrollments benefit_enrollments_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.benefit_enrollments
    ADD CONSTRAINT benefit_enrollments_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.benefit_plans(id) ON DELETE CASCADE;


--
-- Name: benefit_plans benefit_plans_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.benefit_plans
    ADD CONSTRAINT benefit_plans_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: biometric_devices biometric_devices_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biometric_devices
    ADD CONSTRAINT biometric_devices_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: biometric_devices biometric_devices_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biometric_devices
    ADD CONSTRAINT biometric_devices_work_location_id_fkey FOREIGN KEY (work_location_id) REFERENCES public.work_locations(id) ON DELETE SET NULL;


--
-- Name: biometric_raw_logs biometric_raw_logs_attendance_record_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.biometric_raw_logs
    ADD CONSTRAINT biometric_raw_logs_attendance_record_id_fkey FOREIGN KEY (attendance_record_id) REFERENCES public.attendance_records(id) ON DELETE SET NULL;


--
-- Name: branch_finance_policies branch_finance_policies_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.branch_finance_policies
    ADD CONSTRAINT branch_finance_policies_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: branch_payroll_policies branch_payroll_policies_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.branch_payroll_policies
    ADD CONSTRAINT branch_payroll_policies_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: candidate_applications candidate_applications_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidate_applications
    ADD CONSTRAINT candidate_applications_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.candidates(id) ON DELETE CASCADE;


--
-- Name: candidate_applications candidate_applications_job_posting_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidate_applications
    ADD CONSTRAINT candidate_applications_job_posting_id_fkey FOREIGN KEY (job_posting_id) REFERENCES public.job_postings(id) ON DELETE SET NULL;


--
-- Name: candidate_approvals candidate_approvals_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidate_approvals
    ADD CONSTRAINT candidate_approvals_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: candidate_approvals candidate_approvals_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidate_approvals
    ADD CONSTRAINT candidate_approvals_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.candidates(id) ON DELETE CASCADE;


--
-- Name: candidates candidates_assigned_recruiter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidates
    ADD CONSTRAINT candidates_assigned_recruiter_id_fkey FOREIGN KEY (assigned_recruiter_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: candidates candidates_job_posting_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.candidates
    ADD CONSTRAINT candidates_job_posting_id_fkey FOREIGN KEY (job_posting_id) REFERENCES public.job_postings(id) ON DELETE SET NULL;


--
-- Name: complaints_suggestions complaints_suggestions_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints_suggestions
    ADD CONSTRAINT complaints_suggestions_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: complaints_suggestions complaints_suggestions_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.complaints_suggestions
    ADD CONSTRAINT complaints_suggestions_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: contract_types contract_types_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contract_types
    ADD CONSTRAINT contract_types_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: departments departments_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: departments departments_head_of_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_head_of_department_id_fkey FOREIGN KEY (head_of_department_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: departments departments_parent_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_parent_department_id_fkey FOREIGN KEY (parent_department_id) REFERENCES public.departments(id) ON DELETE SET NULL;


--
-- Name: disciplinary_records disciplinary_records_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disciplinary_records
    ADD CONSTRAINT disciplinary_records_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: disciplinary_records disciplinary_records_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disciplinary_records
    ADD CONSTRAINT disciplinary_records_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: divisions divisions_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.divisions
    ADD CONSTRAINT divisions_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: divisions divisions_head_of_division_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.divisions
    ADD CONSTRAINT divisions_head_of_division_id_fkey FOREIGN KEY (head_of_division_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: document_folders document_folders_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_folders
    ADD CONSTRAINT document_folders_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: document_folders document_folders_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_folders
    ADD CONSTRAINT document_folders_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.document_folders(id) ON DELETE CASCADE;


--
-- Name: documents documents_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.documents
    ADD CONSTRAINT documents_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: email_otps email_otps_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_otps
    ADD CONSTRAINT email_otps_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: employee_attendance_location_presence employee_attendance_location_presence_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_attendance_location_presence
    ADD CONSTRAINT employee_attendance_location_presence_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: employee_exits employee_exits_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_exits
    ADD CONSTRAINT employee_exits_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: employee_levels employee_levels_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_levels
    ADD CONSTRAINT employee_levels_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: employee_movements employee_movements_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_movements
    ADD CONSTRAINT employee_movements_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: employee_movements employee_movements_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_movements
    ADD CONSTRAINT employee_movements_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: employee_movements employee_movements_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_movements
    ADD CONSTRAINT employee_movements_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: employee_types employee_types_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employee_types
    ADD CONSTRAINT employee_types_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: employees employees_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: employees employees_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.candidates(id) ON DELETE SET NULL;


--
-- Name: employees employees_default_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_default_work_location_id_fkey FOREIGN KEY (default_work_location_id) REFERENCES public.work_locations(id) ON DELETE SET NULL;


--
-- Name: employees employees_reports_to_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_reports_to_fkey FOREIGN KEY (reports_to) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: employees employees_shift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES public.shifts(id) ON DELETE SET NULL;


--
-- Name: employment_contracts employment_contracts_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_contracts
    ADD CONSTRAINT employment_contracts_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.candidates(id) ON DELETE CASCADE;


--
-- Name: employment_contracts employment_contracts_offer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.employment_contracts
    ADD CONSTRAINT employment_contracts_offer_id_fkey FOREIGN KEY (offer_id) REFERENCES public.offer_letters(id) ON DELETE SET NULL;


--
-- Name: expense_records expense_records_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.expense_records
    ADD CONSTRAINT expense_records_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: hiring_requests hiring_requests_assigned_recruiter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_assigned_recruiter_id_fkey FOREIGN KEY (assigned_recruiter_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: hiring_requests hiring_requests_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: hiring_requests hiring_requests_hiring_manager_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_hiring_manager_id_fkey FOREIGN KEY (hiring_manager_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: hiring_requests hiring_requests_hr_assigned_to_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_hr_assigned_to_id_fkey FOREIGN KEY (hr_assigned_to_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: hiring_requests hiring_requests_jd_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_jd_template_id_fkey FOREIGN KEY (jd_template_id) REFERENCES public.job_description_templates(id) ON DELETE SET NULL;


--
-- Name: hiring_requests hiring_requests_job_posting_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_job_posting_id_fkey FOREIGN KEY (job_posting_id) REFERENCES public.job_postings(id) ON DELETE SET NULL;


--
-- Name: hiring_requests hiring_requests_replacement_for_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_replacement_for_id_fkey FOREIGN KEY (replacement_for_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: hiring_requests hiring_requests_requested_by_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hiring_requests
    ADD CONSTRAINT hiring_requests_requested_by_id_fkey FOREIGN KEY (requested_by_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: holidays holidays_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.holidays
    ADD CONSTRAINT holidays_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: interviews interviews_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interviews
    ADD CONSTRAINT interviews_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.candidates(id) ON DELETE CASCADE;


--
-- Name: interviews interviews_interviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.interviews
    ADD CONSTRAINT interviews_interviewer_id_fkey FOREIGN KEY (interviewer_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: it_asset_approval_settings it_asset_approval_settings_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_approval_settings
    ADD CONSTRAINT it_asset_approval_settings_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- Name: it_asset_approval_settings it_asset_approval_settings_bu_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_approval_settings
    ADD CONSTRAINT it_asset_approval_settings_bu_user_id_fkey FOREIGN KEY (bu_user_id) REFERENCES auth.users(id);


--
-- Name: it_asset_approval_settings it_asset_approval_settings_finance_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_approval_settings
    ADD CONSTRAINT it_asset_approval_settings_finance_user_id_fkey FOREIGN KEY (finance_user_id) REFERENCES auth.users(id);


--
-- Name: it_asset_approval_settings it_asset_approval_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_approval_settings
    ADD CONSTRAINT it_asset_approval_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);


--
-- Name: it_asset_assignments it_asset_assignments_asset_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_assignments
    ADD CONSTRAINT it_asset_assignments_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES public.it_assets(id) ON DELETE RESTRICT;


--
-- Name: it_asset_assignments it_asset_assignments_assignment_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_assignments
    ADD CONSTRAINT it_asset_assignments_assignment_event_id_fkey FOREIGN KEY (assignment_event_id) REFERENCES public.audit_logs(id) ON DELETE SET NULL;


--
-- Name: it_asset_assignments it_asset_assignments_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_assignments
    ADD CONSTRAINT it_asset_assignments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE RESTRICT;


--
-- Name: it_asset_assignments it_asset_assignments_return_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_assignments
    ADD CONSTRAINT it_asset_assignments_return_event_id_fkey FOREIGN KEY (return_event_id) REFERENCES public.audit_logs(id) ON DELETE SET NULL;


--
-- Name: it_asset_categories it_asset_categories_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_categories
    ADD CONSTRAINT it_asset_categories_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_asset_categories it_asset_categories_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_categories
    ADD CONSTRAINT it_asset_categories_type_id_fkey FOREIGN KEY (type_id) REFERENCES public.it_asset_types(id) ON DELETE RESTRICT;


--
-- Name: it_asset_categories it_asset_categories_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_categories
    ADD CONSTRAINT it_asset_categories_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_asset_conditions it_asset_conditions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_conditions
    ADD CONSTRAINT it_asset_conditions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_asset_conditions it_asset_conditions_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_conditions
    ADD CONSTRAINT it_asset_conditions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_asset_purposes it_asset_purposes_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_purposes
    ADD CONSTRAINT it_asset_purposes_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_asset_purposes it_asset_purposes_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_purposes
    ADD CONSTRAINT it_asset_purposes_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_asset_requests it_asset_requests_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_requests
    ADD CONSTRAINT it_asset_requests_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id);


--
-- Name: it_asset_requests it_asset_requests_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_requests
    ADD CONSTRAINT it_asset_requests_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id);


--
-- Name: it_asset_suppliers it_asset_suppliers_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_suppliers
    ADD CONSTRAINT it_asset_suppliers_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_asset_suppliers it_asset_suppliers_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_suppliers
    ADD CONSTRAINT it_asset_suppliers_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_asset_types it_asset_types_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_types
    ADD CONSTRAINT it_asset_types_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_asset_types it_asset_types_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_asset_types
    ADD CONSTRAINT it_asset_types_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: it_assets it_assets_asset_status_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_asset_status_id_fkey FOREIGN KEY (asset_status_id) REFERENCES public.it_asset_statuses(id) ON DELETE RESTRICT;


--
-- Name: it_assets it_assets_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: it_assets it_assets_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.it_asset_categories(id) ON DELETE RESTRICT;


--
-- Name: it_assets it_assets_condition_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_condition_id_fkey FOREIGN KEY (condition_id) REFERENCES public.it_asset_conditions(id) ON DELETE RESTRICT;


--
-- Name: it_assets it_assets_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: it_assets it_assets_purpose_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_purpose_id_fkey FOREIGN KEY (purpose_id) REFERENCES public.it_asset_purposes(id) ON DELETE RESTRICT;


--
-- Name: it_assets it_assets_supplier_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.it_asset_suppliers(id) ON DELETE RESTRICT;


--
-- Name: it_assets it_assets_type_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_type_id_fkey FOREIGN KEY (type_id) REFERENCES public.it_asset_types(id) ON DELETE RESTRICT;


--
-- Name: it_assets it_assets_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_assets
    ADD CONSTRAINT it_assets_work_location_id_fkey FOREIGN KEY (work_location_id) REFERENCES public.work_locations(id) ON DELETE RESTRICT;


--
-- Name: it_tickets it_tickets_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.it_tickets
    ADD CONSTRAINT it_tickets_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: job_description_templates job_description_templates_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_description_templates
    ADD CONSTRAINT job_description_templates_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: job_postings job_postings_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_postings
    ADD CONSTRAINT job_postings_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: job_statuses job_statuses_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.job_statuses
    ADD CONSTRAINT job_statuses_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: leave_decision_events leave_decision_events_actor_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_decision_events
    ADD CONSTRAINT leave_decision_events_actor_employee_id_fkey FOREIGN KEY (actor_employee_id) REFERENCES public.employees(id);


--
-- Name: leave_decision_events leave_decision_events_leave_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_decision_events
    ADD CONSTRAINT leave_decision_events_leave_request_id_fkey FOREIGN KEY (leave_request_id) REFERENCES public.leave_requests(id);


--
-- Name: leave_decision_policies leave_decision_policies_leave_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_decision_policies
    ADD CONSTRAINT leave_decision_policies_leave_request_id_fkey FOREIGN KEY (leave_request_id) REFERENCES public.leave_requests(id);


--
-- Name: leave_requests leave_requests_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leave_requests
    ADD CONSTRAINT leave_requests_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: meeting_rooms meeting_rooms_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.meeting_rooms
    ADD CONSTRAINT meeting_rooms_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: missions missions_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: missions missions_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: missions missions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: missions missions_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.missions
    ADD CONSTRAINT missions_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: offboarding_requests offboarding_requests_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offboarding_requests
    ADD CONSTRAINT offboarding_requests_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: offboarding_tasks offboarding_tasks_offboarding_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offboarding_tasks
    ADD CONSTRAINT offboarding_tasks_offboarding_id_fkey FOREIGN KEY (offboarding_id) REFERENCES public.offboarding_requests(id) ON DELETE CASCADE;


--
-- Name: offer_letters offer_letters_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_letters
    ADD CONSTRAINT offer_letters_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: offer_letters offer_letters_candidate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_letters
    ADD CONSTRAINT offer_letters_candidate_id_fkey FOREIGN KEY (candidate_id) REFERENCES public.candidates(id) ON DELETE CASCADE;


--
-- Name: offer_letters offer_letters_hiring_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_letters
    ADD CONSTRAINT offer_letters_hiring_request_id_fkey FOREIGN KEY (hiring_request_id) REFERENCES public.hiring_requests(id) ON DELETE SET NULL;


--
-- Name: offer_letters offer_letters_job_posting_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offer_letters
    ADD CONSTRAINT offer_letters_job_posting_id_fkey FOREIGN KEY (job_posting_id) REFERENCES public.job_postings(id) ON DELETE SET NULL;


--
-- Name: onboarding_checklist_tasks onboarding_checklist_tasks_onboarding_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.onboarding_checklist_tasks
    ADD CONSTRAINT onboarding_checklist_tasks_onboarding_request_id_fkey FOREIGN KEY (onboarding_request_id) REFERENCES public.onboarding_requests(id) ON DELETE CASCADE;


--
-- Name: onboarding_documents onboarding_documents_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.onboarding_documents
    ADD CONSTRAINT onboarding_documents_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: onboarding_documents onboarding_documents_onboarding_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.onboarding_documents
    ADD CONSTRAINT onboarding_documents_onboarding_request_id_fkey FOREIGN KEY (onboarding_request_id) REFERENCES public.onboarding_requests(id) ON DELETE CASCADE;


--
-- Name: onboarding_requests onboarding_requests_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.onboarding_requests
    ADD CONSTRAINT onboarding_requests_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: overtime_records overtime_records_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overtime_records
    ADD CONSTRAINT overtime_records_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.employees(id);


--
-- Name: overtime_records overtime_records_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overtime_records
    ADD CONSTRAINT overtime_records_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: overtime_records overtime_records_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overtime_records
    ADD CONSTRAINT overtime_records_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: overtime_records overtime_records_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.overtime_records
    ADD CONSTRAINT overtime_records_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: password_reset_requests password_reset_requests_acted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_requests
    ADD CONSTRAINT password_reset_requests_acted_by_fkey FOREIGN KEY (acted_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: password_reset_requests password_reset_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_reset_requests
    ADD CONSTRAINT password_reset_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: payroll_approvals payroll_approvals_run_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_approvals
    ADD CONSTRAINT payroll_approvals_run_id_fkey FOREIGN KEY (run_id) REFERENCES public.payroll_runs(id) ON DELETE CASCADE;


--
-- Name: payroll_records payroll_records_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_records
    ADD CONSTRAINT payroll_records_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: payroll_records payroll_records_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_records
    ADD CONSTRAINT payroll_records_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: payroll_runs payroll_runs_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_runs
    ADD CONSTRAINT payroll_runs_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: performance_goals performance_goals_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performance_goals
    ADD CONSTRAINT performance_goals_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: performance_reviews performance_reviews_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performance_reviews
    ADD CONSTRAINT performance_reviews_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: performance_reviews performance_reviews_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.performance_reviews
    ADD CONSTRAINT performance_reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: positions positions_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.positions
    ADD CONSTRAINT positions_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.app_roles(id) ON DELETE CASCADE;


--
-- Name: room_booking_idempotency room_booking_idempotency_actor_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room_booking_idempotency
    ADD CONSTRAINT room_booking_idempotency_actor_employee_id_fkey FOREIGN KEY (actor_employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: room_booking_idempotency room_booking_idempotency_booking_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room_booking_idempotency
    ADD CONSTRAINT room_booking_idempotency_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES public.room_bookings(id) ON DELETE CASCADE;


--
-- Name: room_bookings room_bookings_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room_bookings
    ADD CONSTRAINT room_bookings_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: room_bookings room_bookings_booked_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room_bookings
    ADD CONSTRAINT room_bookings_booked_by_fkey FOREIGN KEY (booked_by) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: room_bookings room_bookings_cancelled_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room_bookings
    ADD CONSTRAINT room_bookings_cancelled_by_fkey FOREIGN KEY (cancelled_by) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: room_bookings room_bookings_room_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.room_bookings
    ADD CONSTRAINT room_bookings_room_id_fkey FOREIGN KEY (room_id) REFERENCES public.meeting_rooms(id) ON DELETE CASCADE;


--
-- Name: schedule_template_assignments schedule_template_assignments_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_template_assignments
    ADD CONSTRAINT schedule_template_assignments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: schedule_template_assignments schedule_template_assignments_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_template_assignments
    ADD CONSTRAINT schedule_template_assignments_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.schedule_templates(id) ON DELETE CASCADE;


--
-- Name: schedule_templates schedule_templates_site_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.schedule_templates
    ADD CONSTRAINT schedule_templates_site_id_fkey FOREIGN KEY (site_id) REFERENCES public.work_locations(id) ON DELETE SET NULL;


--
-- Name: shift_assignments shift_assignments_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shift_assignments
    ADD CONSTRAINT shift_assignments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: shift_assignments shift_assignments_shift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shift_assignments
    ADD CONSTRAINT shift_assignments_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES public.shifts(id) ON DELETE CASCADE;


--
-- Name: shifts shifts_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shifts
    ADD CONSTRAINT shifts_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: task_activities task_activities_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_activities
    ADD CONSTRAINT task_activities_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: task_activities task_activities_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.task_activities
    ADD CONSTRAINT task_activities_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- Name: tasks tasks_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: tasks tasks_assigned_to_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: telegram_attendance_alerts telegram_attendance_alerts_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_attendance_alerts
    ADD CONSTRAINT telegram_attendance_alerts_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: telegram_attendance_alerts telegram_attendance_alerts_shift_assignment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_attendance_alerts
    ADD CONSTRAINT telegram_attendance_alerts_shift_assignment_id_fkey FOREIGN KEY (shift_assignment_id) REFERENCES public.shift_assignments(id) ON DELETE CASCADE;


--
-- Name: telegram_attendance_alerts telegram_attendance_alerts_shift_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_attendance_alerts
    ADD CONSTRAINT telegram_attendance_alerts_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES public.shifts(id) ON DELETE CASCADE;


--
-- Name: telegram_employee_link_tokens telegram_employee_link_tokens_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_employee_link_tokens
    ADD CONSTRAINT telegram_employee_link_tokens_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: telegram_employee_link_tokens telegram_employee_link_tokens_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_employee_link_tokens
    ADD CONSTRAINT telegram_employee_link_tokens_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: telegram_reminder_deliveries telegram_reminder_deliveries_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.telegram_reminder_deliveries
    ADD CONSTRAINT telegram_reminder_deliveries_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: terminal_device_identifications terminal_device_identifications_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.terminal_device_identifications
    ADD CONSTRAINT terminal_device_identifications_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: time_requests time_requests_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.time_requests
    ADD CONSTRAINT time_requests_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.employees(id);


--
-- Name: time_requests time_requests_approver_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.time_requests
    ADD CONSTRAINT time_requests_approver_id_fkey FOREIGN KEY (approver_id) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: time_requests time_requests_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.time_requests
    ADD CONSTRAINT time_requests_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: time_requests time_requests_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.time_requests
    ADD CONSTRAINT time_requests_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);


--
-- Name: time_requests time_requests_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.time_requests
    ADD CONSTRAINT time_requests_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: time_requests time_requests_work_location_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.time_requests
    ADD CONSTRAINT time_requests_work_location_id_fkey FOREIGN KEY (work_location_id) REFERENCES public.work_locations(id) ON DELETE SET NULL;


--
-- Name: tool_assignments tool_assignments_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_assignments
    ADD CONSTRAINT tool_assignments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: tool_assignments tool_assignments_tool_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_assignments
    ADD CONSTRAINT tool_assignments_tool_id_fkey FOREIGN KEY (tool_id) REFERENCES public.tools(id) ON DELETE CASCADE;


--
-- Name: tool_usages tool_usages_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_usages
    ADD CONSTRAINT tool_usages_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: tool_usages tool_usages_tool_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tool_usages
    ADD CONSTRAINT tool_usages_tool_id_fkey FOREIGN KEY (tool_id) REFERENCES public.tools(id) ON DELETE CASCADE;


--
-- Name: tools tools_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tools
    ADD CONSTRAINT tools_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: training_courses training_courses_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_courses
    ADD CONSTRAINT training_courses_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: training_enrollments training_enrollments_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_enrollments
    ADD CONSTRAINT training_enrollments_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.training_courses(id) ON DELETE CASCADE;


--
-- Name: training_enrollments training_enrollments_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_enrollments
    ADD CONSTRAINT training_enrollments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: user_role_assignments user_role_assignments_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.app_roles(id) ON DELETE SET NULL;


--
-- Name: user_role_assignments user_role_assignments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_role_assignments
    ADD CONSTRAINT user_role_assignments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: user_sessions user_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: webauthn_challenges webauthn_challenges_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webauthn_challenges
    ADD CONSTRAINT webauthn_challenges_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: webauthn_credentials webauthn_credentials_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webauthn_credentials
    ADD CONSTRAINT webauthn_credentials_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: work_locations work_locations_asset_settings_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_locations
    ADD CONSTRAINT work_locations_asset_settings_created_by_fkey FOREIGN KEY (asset_settings_created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: work_locations work_locations_asset_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_locations
    ADD CONSTRAINT work_locations_asset_settings_updated_by_fkey FOREIGN KEY (asset_settings_updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: work_locations work_locations_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_locations
    ADD CONSTRAINT work_locations_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;


--
-- Name: work_logs work_logs_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.work_logs
    ADD CONSTRAINT work_logs_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: working_outside working_outside_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.working_outside
    ADD CONSTRAINT working_outside_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.employees(id) ON DELETE SET NULL;


--
-- Name: working_outside working_outside_branch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.working_outside
    ADD CONSTRAINT working_outside_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE SET NULL;


--
-- Name: working_outside working_outside_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.working_outside
    ADD CONSTRAINT working_outside_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: working_outside working_outside_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.working_outside
    ADD CONSTRAINT working_outside_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(id) ON DELETE CASCADE;


--
-- Name: audit_log_entries; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.audit_log_entries ENABLE ROW LEVEL SECURITY;

--
-- Name: flow_state; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.flow_state ENABLE ROW LEVEL SECURITY;

--
-- Name: identities; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.identities ENABLE ROW LEVEL SECURITY;

--
-- Name: instances; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.instances ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_amr_claims; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.mfa_amr_claims ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_challenges; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.mfa_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: mfa_factors; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.mfa_factors ENABLE ROW LEVEL SECURITY;

--
-- Name: one_time_tokens; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.one_time_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: refresh_tokens; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.refresh_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: saml_providers; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.saml_providers ENABLE ROW LEVEL SECURITY;

--
-- Name: saml_relay_states; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.saml_relay_states ENABLE ROW LEVEL SECURITY;

--
-- Name: schema_migrations; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.schema_migrations ENABLE ROW LEVEL SECURITY;

--
-- Name: sessions; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: sso_domains; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.sso_domains ENABLE ROW LEVEL SECURITY;

--
-- Name: sso_providers; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.sso_providers ENABLE ROW LEVEL SECURITY;

--
-- Name: users; Type: ROW SECURITY; Schema: auth; Owner: -
--

ALTER TABLE auth.users ENABLE ROW LEVEL SECURITY;

--
-- Name: job_statuses Admins can manage job_statuses; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage job_statuses" ON public.job_statuses USING ((EXISTS ( SELECT 1
   FROM (public.user_role_assignments ura
     JOIN public.app_roles ar ON ((ar.id = ura.role_id)))
  WHERE ((ura.user_id = auth.uid()) AND ((ar.is_admin = true) OR (ar.name = ANY (ARRAY['Super Admin'::text, 'Admin'::text, 'HR Manager'::text])))))));


--
-- Name: holidays Allow all authenticated delete holidays; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated delete holidays" ON public.holidays FOR DELETE TO authenticated USING (true);


--
-- Name: overtime_records Allow all authenticated delete overtime_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated delete overtime_records" ON public.overtime_records FOR DELETE TO authenticated USING (true);


--
-- Name: schedule_template_assignments Allow all authenticated delete schedule_template_assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated delete schedule_template_assignments" ON public.schedule_template_assignments FOR DELETE TO authenticated USING (true);


--
-- Name: schedule_templates Allow all authenticated delete schedule_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated delete schedule_templates" ON public.schedule_templates FOR DELETE TO authenticated USING (true);


--
-- Name: holidays Allow all authenticated insert holidays; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated insert holidays" ON public.holidays FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: overtime_records Allow all authenticated insert overtime_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated insert overtime_records" ON public.overtime_records FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: schedule_template_assignments Allow all authenticated insert schedule_template_assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated insert schedule_template_assignments" ON public.schedule_template_assignments FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: schedule_templates Allow all authenticated insert schedule_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated insert schedule_templates" ON public.schedule_templates FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: holidays Allow all authenticated read holidays; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated read holidays" ON public.holidays FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: overtime_records Allow all authenticated read overtime_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated read overtime_records" ON public.overtime_records FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: schedule_template_assignments Allow all authenticated read schedule_template_assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated read schedule_template_assignments" ON public.schedule_template_assignments FOR SELECT TO authenticated USING (true);


--
-- Name: schedule_templates Allow all authenticated read schedule_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated read schedule_templates" ON public.schedule_templates FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: attendance_records Allow all authenticated update attendance_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated update attendance_records" ON public.attendance_records FOR UPDATE TO authenticated USING (true) WITH CHECK (true);


--
-- Name: holidays Allow all authenticated update holidays; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated update holidays" ON public.holidays FOR UPDATE TO authenticated USING (true) WITH CHECK (true);


--
-- Name: overtime_records Allow all authenticated update overtime_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated update overtime_records" ON public.overtime_records FOR UPDATE TO authenticated USING (true) WITH CHECK (true);


--
-- Name: schedule_template_assignments Allow all authenticated update schedule_template_assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated update schedule_template_assignments" ON public.schedule_template_assignments FOR UPDATE TO authenticated USING (true) WITH CHECK (true);


--
-- Name: schedule_templates Allow all authenticated update schedule_templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated update schedule_templates" ON public.schedule_templates FOR UPDATE TO authenticated USING (true) WITH CHECK (true);


--
-- Name: job_description_templates Allow all authenticated users to insert JD templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated users to insert JD templates" ON public.job_description_templates FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: job_description_templates Allow all authenticated users to read JD templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated users to read JD templates" ON public.job_description_templates FOR SELECT TO authenticated USING (true);


--
-- Name: job_description_templates Allow all authenticated users to update JD templates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated users to update JD templates" ON public.job_description_templates FOR UPDATE TO authenticated USING (true);


--
-- Name: candidate_approvals Allow all authenticated users to view candidate approvals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated users to view candidate approvals" ON public.candidate_approvals FOR SELECT TO authenticated USING (true);


--
-- Name: departments Allow all authenticated users to view departments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated users to view departments" ON public.departments FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: offer_letters Allow all authenticated users to view offer letters; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all authenticated users to view offer letters" ON public.offer_letters FOR SELECT TO authenticated USING (true);


--
-- Name: document_folders Allow all delete document_folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all delete document_folders" ON public.document_folders FOR DELETE USING (true);


--
-- Name: document_folders Allow all insert document_folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all insert document_folders" ON public.document_folders FOR INSERT WITH CHECK (true);


--
-- Name: audit_logs Allow all on audit_logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all on audit_logs" ON public.audit_logs USING (true) WITH CHECK (true);


--
-- Name: employment_contracts Allow all on employment_contracts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all on employment_contracts" ON public.employment_contracts USING (true) WITH CHECK (true);


--
-- Name: document_folders Allow all read document_folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all read document_folders" ON public.document_folders FOR SELECT USING (true);


--
-- Name: document_folders Allow all update document_folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all update document_folders" ON public.document_folders FOR UPDATE USING (true);


--
-- Name: employee_movements Allow all users to delete employee_movements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all users to delete employee_movements" ON public.employee_movements FOR DELETE USING (true);


--
-- Name: positions Allow all users to delete positions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all users to delete positions" ON public.positions FOR DELETE USING (true);


--
-- Name: employee_movements Allow all users to insert employee_movements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all users to insert employee_movements" ON public.employee_movements FOR INSERT WITH CHECK (true);


--
-- Name: positions Allow all users to insert positions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all users to insert positions" ON public.positions FOR INSERT WITH CHECK (true);


--
-- Name: employee_movements Allow all users to update employee_movements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all users to update employee_movements" ON public.employee_movements FOR UPDATE USING (true) WITH CHECK (true);


--
-- Name: positions Allow all users to update positions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all users to update positions" ON public.positions FOR UPDATE USING (true) WITH CHECK (true);


--
-- Name: employee_movements Allow all users to view employee_movements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all users to view employee_movements" ON public.employee_movements FOR SELECT USING ((deleted_at IS NULL));


--
-- Name: positions Allow all users to view positions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow all users to view positions" ON public.positions FOR SELECT USING ((deleted_at IS NULL));


--
-- Name: biometric_device_commands Allow authenticated insert biometric_device_commands; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated insert biometric_device_commands" ON public.biometric_device_commands FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: biometric_device_commands Allow authenticated read biometric_device_commands; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated read biometric_device_commands" ON public.biometric_device_commands FOR SELECT TO authenticated USING (true);


--
-- Name: candidate_approvals Allow authenticated users to delete candidate approvals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated users to delete candidate approvals" ON public.candidate_approvals FOR DELETE TO authenticated USING (true);


--
-- Name: departments Allow authenticated users to delete departments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated users to delete departments" ON public.departments FOR DELETE TO authenticated USING (true);


--
-- Name: offer_letters Allow authenticated users to delete offer letters; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated users to delete offer letters" ON public.offer_letters FOR DELETE TO authenticated USING (true);


--
-- Name: candidate_approvals Allow authenticated users to insert candidate approvals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated users to insert candidate approvals" ON public.candidate_approvals FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: departments Allow authenticated users to insert departments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated users to insert departments" ON public.departments FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: offer_letters Allow authenticated users to insert offer letters; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated users to insert offer letters" ON public.offer_letters FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: candidate_approvals Allow authenticated users to update candidate approvals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated users to update candidate approvals" ON public.candidate_approvals FOR UPDATE TO authenticated USING (true);


--
-- Name: departments Allow authenticated users to update departments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated users to update departments" ON public.departments FOR UPDATE TO authenticated USING (true);


--
-- Name: offer_letters Allow authenticated users to update offer letters; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow authenticated users to update offer letters" ON public.offer_letters FOR UPDATE TO authenticated USING (true);


--
-- Name: contract_types Allow delete access to authenticated users for contract_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow delete access to authenticated users for contract_types" ON public.contract_types FOR DELETE TO authenticated USING (true);


--
-- Name: employee_levels Allow delete access to authenticated users for employee_levels; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow delete access to authenticated users for employee_levels" ON public.employee_levels FOR DELETE TO authenticated USING (true);


--
-- Name: employee_types Allow delete access to authenticated users for employee_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow delete access to authenticated users for employee_types" ON public.employee_types FOR DELETE TO authenticated USING (true);


--
-- Name: hiring_requests Allow delete hiring_requests for authenticated users; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow delete hiring_requests for authenticated users" ON public.hiring_requests FOR DELETE TO authenticated USING (true);


--
-- Name: contract_types Allow insert access to authenticated users for contract_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow insert access to authenticated users for contract_types" ON public.contract_types FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: employee_levels Allow insert access to authenticated users for employee_levels; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow insert access to authenticated users for employee_levels" ON public.employee_levels FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: employee_types Allow insert access to authenticated users for employee_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow insert access to authenticated users for employee_types" ON public.employee_types FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: contract_types Allow read access to authenticated users for contract_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow read access to authenticated users for contract_types" ON public.contract_types FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: employee_levels Allow read access to authenticated users for employee_levels; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow read access to authenticated users for employee_levels" ON public.employee_levels FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: employee_types Allow read access to authenticated users for employee_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow read access to authenticated users for employee_types" ON public.employee_types FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: biometric_device_commands Allow service role full access to biometric_device_commands; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow service role full access to biometric_device_commands" ON public.biometric_device_commands TO service_role USING (true) WITH CHECK (true);


--
-- Name: contract_types Allow update access to authenticated users for contract_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow update access to authenticated users for contract_types" ON public.contract_types FOR UPDATE TO authenticated USING (true) WITH CHECK (true);


--
-- Name: employee_levels Allow update access to authenticated users for employee_levels; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow update access to authenticated users for employee_levels" ON public.employee_levels FOR UPDATE TO authenticated USING (true) WITH CHECK (true);


--
-- Name: employee_types Allow update access to authenticated users for employee_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Allow update access to authenticated users for employee_types" ON public.employee_types FOR UPDATE TO authenticated USING (true) WITH CHECK (true);


--
-- Name: complaints_suggestions Authenticated users can delete complaints_suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can delete complaints_suggestions" ON public.complaints_suggestions FOR DELETE USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_rate_items Authenticated users can delete employee_rate_items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can delete employee_rate_items" ON public.employee_rate_items FOR DELETE USING ((auth.role() = 'authenticated'::text));


--
-- Name: exit_reason_types Authenticated users can delete exit_reason_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can delete exit_reason_types" ON public.exit_reason_types FOR DELETE USING ((auth.role() = 'authenticated'::text));


--
-- Name: exit_status_types Authenticated users can delete exit_status_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can delete exit_status_types" ON public.exit_status_types FOR DELETE USING ((auth.role() = 'authenticated'::text));


--
-- Name: exit_types Authenticated users can delete exit_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can delete exit_types" ON public.exit_types FOR DELETE USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_exits Authenticated users can delete exits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can delete exits" ON public.employee_exits FOR DELETE USING ((auth.role() = 'authenticated'::text));


--
-- Name: warning_types Authenticated users can delete warning_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can delete warning_types" ON public.warning_types FOR DELETE USING ((auth.role() = 'authenticated'::text));


--
-- Name: complaints_suggestions Authenticated users can insert complaints_suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert complaints_suggestions" ON public.complaints_suggestions FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));


--
-- Name: employee_field_settings Authenticated users can insert employee_field_settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert employee_field_settings" ON public.employee_field_settings FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));


--
-- Name: employee_rate_items Authenticated users can insert employee_rate_items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert employee_rate_items" ON public.employee_rate_items FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));


--
-- Name: employee_settings Authenticated users can insert employee_settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert employee_settings" ON public.employee_settings FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));


--
-- Name: exit_reason_types Authenticated users can insert exit_reason_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert exit_reason_types" ON public.exit_reason_types FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));


--
-- Name: exit_status_types Authenticated users can insert exit_status_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert exit_status_types" ON public.exit_status_types FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));


--
-- Name: exit_types Authenticated users can insert exit_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert exit_types" ON public.exit_types FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));


--
-- Name: employee_exits Authenticated users can insert exits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert exits" ON public.employee_exits FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));


--
-- Name: warning_types Authenticated users can insert warning_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can insert warning_types" ON public.warning_types FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));


--
-- Name: complaints_suggestions Authenticated users can read complaints_suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can read complaints_suggestions" ON public.complaints_suggestions FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_field_settings Authenticated users can read employee_field_settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can read employee_field_settings" ON public.employee_field_settings FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_rate_items Authenticated users can read employee_rate_items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can read employee_rate_items" ON public.employee_rate_items FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_settings Authenticated users can read employee_settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can read employee_settings" ON public.employee_settings FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: exit_reason_types Authenticated users can read exit_reason_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can read exit_reason_types" ON public.exit_reason_types FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: exit_status_types Authenticated users can read exit_status_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can read exit_status_types" ON public.exit_status_types FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: exit_types Authenticated users can read exit_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can read exit_types" ON public.exit_types FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_exits Authenticated users can read exits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can read exits" ON public.employee_exits FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: warning_types Authenticated users can read warning_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can read warning_types" ON public.warning_types FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: complaints_suggestions Authenticated users can update complaints_suggestions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update complaints_suggestions" ON public.complaints_suggestions FOR UPDATE USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_field_settings Authenticated users can update employee_field_settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update employee_field_settings" ON public.employee_field_settings FOR UPDATE USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_rate_items Authenticated users can update employee_rate_items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update employee_rate_items" ON public.employee_rate_items FOR UPDATE USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_settings Authenticated users can update employee_settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update employee_settings" ON public.employee_settings FOR UPDATE USING ((auth.role() = 'authenticated'::text));


--
-- Name: exit_reason_types Authenticated users can update exit_reason_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update exit_reason_types" ON public.exit_reason_types FOR UPDATE USING ((auth.role() = 'authenticated'::text));


--
-- Name: exit_status_types Authenticated users can update exit_status_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update exit_status_types" ON public.exit_status_types FOR UPDATE USING ((auth.role() = 'authenticated'::text));


--
-- Name: exit_types Authenticated users can update exit_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update exit_types" ON public.exit_types FOR UPDATE USING ((auth.role() = 'authenticated'::text));


--
-- Name: employee_exits Authenticated users can update exits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update exits" ON public.employee_exits FOR UPDATE USING ((auth.role() = 'authenticated'::text));


--
-- Name: warning_types Authenticated users can update warning_types; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated users can update warning_types" ON public.warning_types FOR UPDATE USING ((auth.role() = 'authenticated'::text));


--
-- Name: email_otps Service role full access on email_otps; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role full access on email_otps" ON public.email_otps USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));


--
-- Name: rate_limits Service role full access on rate_limits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service role full access on rate_limits" ON public.rate_limits USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));


--
-- Name: al_carry_forwards; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.al_carry_forwards ENABLE ROW LEVEL SECURITY;

--
-- Name: announcement_acknowledgements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.announcement_acknowledgements ENABLE ROW LEVEL SECURITY;

--
-- Name: announcements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

--
-- Name: app_access; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.app_access ENABLE ROW LEVEL SECURITY;

--
-- Name: app_cache; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.app_cache ENABLE ROW LEVEL SECURITY;

--
-- Name: app_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.app_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: app_roles app_roles_admin_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_roles_admin_delete ON public.app_roles FOR DELETE TO authenticated USING (((public.is_super_admin() AND (is_admin = false) AND (name <> 'Super Admin'::text)) OR (public.is_branch_admin() AND (is_admin = false) AND (name <> 'Super Admin'::text) AND (branch_id IS NOT NULL) AND (branch_id = public.get_my_branch_id()))));


--
-- Name: app_roles app_roles_admin_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_roles_admin_insert ON public.app_roles FOR INSERT TO authenticated WITH CHECK ((public.is_super_admin() OR (public.is_branch_admin() AND (is_admin = false) AND (name <> 'Super Admin'::text) AND (branch_id IS NOT NULL) AND (branch_id = public.get_my_branch_id()))));


--
-- Name: app_roles app_roles_admin_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_roles_admin_update ON public.app_roles FOR UPDATE TO authenticated USING ((public.is_super_admin() OR (public.is_branch_admin() AND (is_admin = false) AND (name <> 'Super Admin'::text) AND (branch_id IS NOT NULL) AND (branch_id = public.get_my_branch_id())))) WITH CHECK ((public.is_super_admin() OR (public.is_branch_admin() AND (is_admin = false) AND (name <> 'Super Admin'::text) AND (branch_id IS NOT NULL) AND (branch_id = public.get_my_branch_id()))));


--
-- Name: app_roles app_roles_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_roles_select ON public.app_roles FOR SELECT TO authenticated USING ((public.is_super_admin() OR (branch_id IS NULL) OR (branch_id = public.get_my_branch_id())));


--
-- Name: app_usage_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.app_usage_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_flow_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.approval_flow_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_flows; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.approval_flows ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_instances; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.approval_instances ENABLE ROW LEVEL SECURITY;

--
-- Name: approval_modules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.approval_modules ENABLE ROW LEVEL SECURITY;

--
-- Name: attendance_geofence_days; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.attendance_geofence_days ENABLE ROW LEVEL SECURITY;

--
-- Name: attendance_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;

--
-- Name: attendance_schedule_overrides; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.attendance_schedule_overrides ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: auth_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.auth_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: benefit_enrollments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.benefit_enrollments ENABLE ROW LEVEL SECURITY;

--
-- Name: benefit_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.benefit_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: biometric_device_commands; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biometric_device_commands ENABLE ROW LEVEL SECURITY;

--
-- Name: biometric_devices; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biometric_devices ENABLE ROW LEVEL SECURITY;

--
-- Name: biometric_devices biometric_devices_admin_modify; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY biometric_devices_admin_modify ON public.biometric_devices TO authenticated USING ((public.is_super_admin() OR public.is_branch_admin()));


--
-- Name: biometric_devices biometric_devices_admin_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY biometric_devices_admin_read ON public.biometric_devices FOR SELECT TO authenticated USING (true);


--
-- Name: biometric_raw_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.biometric_raw_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: biometric_raw_logs biometric_raw_logs_admin_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY biometric_raw_logs_admin_read ON public.biometric_raw_logs FOR SELECT TO authenticated USING (true);


--
-- Name: branch_finance_policies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.branch_finance_policies ENABLE ROW LEVEL SECURITY;

--
-- Name: branch_payroll_policies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.branch_payroll_policies ENABLE ROW LEVEL SECURITY;

--
-- Name: branches; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

--
-- Name: candidate_applications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.candidate_applications ENABLE ROW LEVEL SECURITY;

--
-- Name: candidate_approvals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.candidate_approvals ENABLE ROW LEVEL SECURITY;

--
-- Name: candidates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;

--
-- Name: complaints_suggestions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.complaints_suggestions ENABLE ROW LEVEL SECURITY;

--
-- Name: contract_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.contract_types ENABLE ROW LEVEL SECURITY;

--
-- Name: departments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

--
-- Name: disciplinary_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.disciplinary_records ENABLE ROW LEVEL SECURITY;

--
-- Name: divisions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.divisions ENABLE ROW LEVEL SECURITY;

--
-- Name: divisions divisions_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY divisions_delete ON public.divisions FOR DELETE USING (true);


--
-- Name: divisions divisions_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY divisions_insert ON public.divisions FOR INSERT WITH CHECK (true);


--
-- Name: divisions divisions_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY divisions_select ON public.divisions FOR SELECT USING (true);


--
-- Name: divisions divisions_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY divisions_update ON public.divisions FOR UPDATE USING (true) WITH CHECK (true);


--
-- Name: document_folders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.document_folders ENABLE ROW LEVEL SECURITY;

--
-- Name: documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

--
-- Name: email_otps; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.email_otps ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_attendance_location_presence; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employee_attendance_location_presence ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_exits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employee_exits ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_field_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employee_field_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_levels; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employee_levels ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_movements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employee_movements ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_rate_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employee_rate_items ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employee_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: employee_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employee_types ENABLE ROW LEVEL SECURITY;

--
-- Name: employees; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;

--
-- Name: employment_contracts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.employment_contracts ENABLE ROW LEVEL SECURITY;

--
-- Name: exit_reason_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exit_reason_types ENABLE ROW LEVEL SECURITY;

--
-- Name: exit_status_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exit_status_types ENABLE ROW LEVEL SECURITY;

--
-- Name: exit_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exit_types ENABLE ROW LEVEL SECURITY;

--
-- Name: expense_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.expense_records ENABLE ROW LEVEL SECURITY;

--
-- Name: fcm_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fcm_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: hiring_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.hiring_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: holiday_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.holiday_types ENABLE ROW LEVEL SECURITY;

--
-- Name: holiday_types holiday_types_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY holiday_types_delete ON public.holiday_types FOR DELETE TO authenticated USING (public.can_manage_holiday_types());


--
-- Name: holiday_types holiday_types_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY holiday_types_insert ON public.holiday_types FOR INSERT TO authenticated WITH CHECK (((deleted_at IS NULL) AND public.can_manage_holiday_types()));


--
-- Name: holiday_types holiday_types_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY holiday_types_select ON public.holiday_types FOR SELECT TO authenticated USING (((deleted_at IS NULL) OR public.can_manage_holiday_types()));


--
-- Name: holiday_types holiday_types_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY holiday_types_update ON public.holiday_types FOR UPDATE TO authenticated USING (((deleted_at IS NULL) AND public.can_manage_holiday_types())) WITH CHECK (public.can_manage_holiday_types());


--
-- Name: holidays; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.holidays ENABLE ROW LEVEL SECURITY;

--
-- Name: interviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;

--
-- Name: it_asset_approval_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_asset_approval_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: it_asset_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_asset_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: it_asset_categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_asset_categories ENABLE ROW LEVEL SECURITY;

--
-- Name: it_asset_conditions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_asset_conditions ENABLE ROW LEVEL SECURITY;

--
-- Name: it_asset_purposes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_asset_purposes ENABLE ROW LEVEL SECURITY;

--
-- Name: it_asset_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_asset_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: it_asset_statuses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_asset_statuses ENABLE ROW LEVEL SECURITY;

--
-- Name: it_asset_suppliers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_asset_suppliers ENABLE ROW LEVEL SECURITY;

--
-- Name: it_asset_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_asset_types ENABLE ROW LEVEL SECURITY;

--
-- Name: it_assets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_assets ENABLE ROW LEVEL SECURITY;

--
-- Name: it_tickets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.it_tickets ENABLE ROW LEVEL SECURITY;

--
-- Name: job_description_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.job_description_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: job_postings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.job_postings ENABLE ROW LEVEL SECURITY;

--
-- Name: job_statuses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.job_statuses ENABLE ROW LEVEL SECURITY;

--
-- Name: leave_approval_flows; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leave_approval_flows ENABLE ROW LEVEL SECURITY;

--
-- Name: leave_approval_flows leave_approval_flows_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_approval_flows_delete ON public.leave_approval_flows FOR DELETE USING (true);


--
-- Name: leave_approval_flows leave_approval_flows_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_approval_flows_insert ON public.leave_approval_flows FOR INSERT WITH CHECK (true);


--
-- Name: leave_approval_flows leave_approval_flows_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_approval_flows_select ON public.leave_approval_flows FOR SELECT USING (true);


--
-- Name: leave_approval_flows leave_approval_flows_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_approval_flows_update ON public.leave_approval_flows FOR UPDATE USING (true);


--
-- Name: leave_approval_groups; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leave_approval_groups ENABLE ROW LEVEL SECURITY;

--
-- Name: leave_approval_groups leave_approval_groups_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_approval_groups_delete ON public.leave_approval_groups FOR DELETE USING (true);


--
-- Name: leave_approval_groups leave_approval_groups_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_approval_groups_insert ON public.leave_approval_groups FOR INSERT WITH CHECK (true);


--
-- Name: leave_approval_groups leave_approval_groups_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_approval_groups_select ON public.leave_approval_groups FOR SELECT USING (true);


--
-- Name: leave_approval_groups leave_approval_groups_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_approval_groups_update ON public.leave_approval_groups FOR UPDATE USING (true);


--
-- Name: leave_decision_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leave_decision_events ENABLE ROW LEVEL SECURITY;

--
-- Name: leave_decision_policies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leave_decision_policies ENABLE ROW LEVEL SECURITY;

--
-- Name: leave_entitlement_rules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leave_entitlement_rules ENABLE ROW LEVEL SECURITY;

--
-- Name: leave_entitlement_rules leave_entitlement_rules_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_entitlement_rules_delete ON public.leave_entitlement_rules FOR DELETE USING (true);


--
-- Name: leave_entitlement_rules leave_entitlement_rules_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_entitlement_rules_insert ON public.leave_entitlement_rules FOR INSERT WITH CHECK (true);


--
-- Name: leave_entitlement_rules leave_entitlement_rules_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_entitlement_rules_select ON public.leave_entitlement_rules FOR SELECT USING (true);


--
-- Name: leave_entitlement_rules leave_entitlement_rules_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_entitlement_rules_update ON public.leave_entitlement_rules FOR UPDATE USING (true);


--
-- Name: leave_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: leave_type_policies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leave_type_policies ENABLE ROW LEVEL SECURITY;

--
-- Name: leave_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leave_types ENABLE ROW LEVEL SECURITY;

--
-- Name: leave_types leave_types_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_types_delete ON public.leave_types FOR DELETE TO authenticated USING (true);


--
-- Name: leave_types leave_types_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_types_insert ON public.leave_types FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: leave_types leave_types_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_types_select ON public.leave_types FOR SELECT TO authenticated USING (true);


--
-- Name: leave_types leave_types_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY leave_types_update ON public.leave_types FOR UPDATE TO authenticated USING (true);


--
-- Name: meeting_rooms; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.meeting_rooms ENABLE ROW LEVEL SECURITY;

--
-- Name: meeting_rooms meeting_rooms_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY meeting_rooms_delete ON public.meeting_rooms FOR DELETE TO authenticated USING (true);


--
-- Name: meeting_rooms meeting_rooms_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY meeting_rooms_insert ON public.meeting_rooms FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: meeting_rooms meeting_rooms_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY meeting_rooms_select ON public.meeting_rooms FOR SELECT TO authenticated USING (true);


--
-- Name: meeting_rooms meeting_rooms_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY meeting_rooms_update ON public.meeting_rooms FOR UPDATE TO authenticated USING (true);


--
-- Name: missions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;

--
-- Name: missions missions_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY missions_delete ON public.missions FOR DELETE TO authenticated USING (true);


--
-- Name: missions missions_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY missions_insert ON public.missions FOR INSERT TO authenticated WITH CHECK ((deleted_at IS NULL));


--
-- Name: missions missions_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY missions_select ON public.missions FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: missions missions_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY missions_update ON public.missions FOR UPDATE TO authenticated USING ((deleted_at IS NULL)) WITH CHECK (true);


--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: offboarding_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.offboarding_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: offboarding_tasks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.offboarding_tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: offer_letters; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.offer_letters ENABLE ROW LEVEL SECURITY;

--
-- Name: onboarding_checklist_tasks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.onboarding_checklist_tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: onboarding_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.onboarding_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: onboarding_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.onboarding_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: overtime_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.overtime_records ENABLE ROW LEVEL SECURITY;

--
-- Name: password_reset_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: payroll_approvals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payroll_approvals ENABLE ROW LEVEL SECURITY;

--
-- Name: payroll_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payroll_records ENABLE ROW LEVEL SECURITY;

--
-- Name: payroll_runs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;

--
-- Name: performance_goals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.performance_goals ENABLE ROW LEVEL SECURITY;

--
-- Name: performance_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.performance_reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: positions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;

--
-- Name: rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: app_roles rbac_api_app_roles_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_app_roles_delete ON public.app_roles FOR DELETE TO rbac_api USING ((public.rbac_is_global_admin() AND (NOT (COALESCE(is_admin, false) AND (branch_id IS NULL)))));


--
-- Name: app_roles rbac_api_app_roles_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_app_roles_insert ON public.app_roles FOR INSERT TO rbac_api WITH CHECK (public.rbac_is_global_admin());


--
-- Name: app_roles rbac_api_app_roles_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_app_roles_select ON public.app_roles FOR SELECT TO rbac_api USING (public.rbac_is_role_manager());


--
-- Name: app_roles rbac_api_app_roles_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_app_roles_update ON public.app_roles FOR UPDATE TO rbac_api USING ((public.rbac_is_global_admin() AND (NOT (COALESCE(is_admin, false) AND (branch_id IS NULL))))) WITH CHECK ((public.rbac_is_global_admin() AND (NOT (COALESCE(is_admin, false) AND (branch_id IS NULL)))));


--
-- Name: audit_logs rbac_api_audit_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_audit_insert ON public.audit_logs FOR INSERT TO rbac_api WITH CHECK (((module = 'roles'::text) AND public.rbac_is_role_manager()));


--
-- Name: audit_logs rbac_api_audit_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_audit_select ON public.audit_logs FOR SELECT TO rbac_api USING (((module = 'roles'::text) AND public.rbac_is_role_manager()));


--
-- Name: password_reset_requests rbac_api_password_reset_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_password_reset_select ON public.password_reset_requests FOR SELECT TO rbac_api USING (public.rbac_is_role_manager());


--
-- Name: password_reset_requests rbac_api_password_reset_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_password_reset_update ON public.password_reset_requests FOR UPDATE TO rbac_api USING (public.rbac_is_role_manager()) WITH CHECK (public.rbac_is_role_manager());


--
-- Name: role_permissions rbac_api_role_permissions_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_role_permissions_delete ON public.role_permissions FOR DELETE TO rbac_api USING ((public.rbac_is_global_admin() AND (NOT public.rbac_role_is_locked(role_id))));


--
-- Name: role_permissions rbac_api_role_permissions_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_role_permissions_insert ON public.role_permissions FOR INSERT TO rbac_api WITH CHECK ((public.rbac_is_global_admin() AND (NOT public.rbac_role_is_locked(role_id))));


--
-- Name: role_permissions rbac_api_role_permissions_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_role_permissions_select ON public.role_permissions FOR SELECT TO rbac_api USING (public.rbac_is_role_manager());


--
-- Name: user_role_assignments rbac_api_ura_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rbac_api_ura_select ON public.user_role_assignments FOR SELECT TO rbac_api USING ((public.rbac_is_global_admin() OR (user_id = auth.uid()) OR (public.rbac_is_branch_admin() AND ((EXISTS ( SELECT 1
   FROM public.app_roles ar
  WHERE ((ar.id = user_role_assignments.role_id) AND (ar.branch_id = public.rbac_caller_branch_id())))) OR public.rbac_email_in_caller_branch(email)))));


--
-- Name: role_permissions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

--
-- Name: role_permissions role_permissions_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY role_permissions_delete ON public.role_permissions FOR DELETE TO authenticated USING (public.is_super_admin());


--
-- Name: role_permissions role_permissions_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY role_permissions_insert ON public.role_permissions FOR INSERT TO authenticated WITH CHECK (public.is_super_admin());


--
-- Name: role_permissions role_permissions_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY role_permissions_select ON public.role_permissions FOR SELECT TO authenticated USING (true);


--
-- Name: role_permissions role_permissions_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY role_permissions_update ON public.role_permissions FOR UPDATE TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());


--
-- Name: room_booking_idempotency; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.room_booking_idempotency ENABLE ROW LEVEL SECURITY;

--
-- Name: room_bookings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.room_bookings ENABLE ROW LEVEL SECURITY;

--
-- Name: room_bookings room_bookings_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY room_bookings_delete ON public.room_bookings FOR DELETE TO authenticated USING (((booked_by IN ( SELECT employees.id
   FROM public.employees
  WHERE ((lower(COALESCE(employees.email, ''::text)) = lower((auth.jwt() ->> 'email'::text))) OR (regexp_replace(COALESCE(employees.phone, ''::text), '\D'::text, ''::text, 'g'::text) = regexp_replace(replace(replace(COALESCE((auth.jwt() ->> 'email'::text), ''::text), '@phone.hrmsystem.local'::text, ''::text), 'phone_'::text, ''::text), '\D'::text, ''::text, 'g'::text))))) OR public.is_super_admin() OR (EXISTS ( SELECT 1
   FROM (public.user_role_assignments ura
     JOIN public.app_roles ar ON ((ar.id = ura.role_id)))
  WHERE ((ura.user_id = auth.uid()) AND ((ar.is_admin = true) OR (ar.allowed_modules @> '{*}'::text[]) OR (ar.meeting_rooms_approve = true) OR (ar.name = ANY (ARRAY['HR Manager'::text, 'Super Admin'::text, 'Admin'::text]))))))));


--
-- Name: room_bookings room_bookings_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY room_bookings_insert ON public.room_bookings FOR INSERT TO authenticated WITH CHECK (true);


--
-- Name: room_bookings room_bookings_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY room_bookings_select ON public.room_bookings FOR SELECT TO authenticated USING (true);


--
-- Name: room_bookings room_bookings_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY room_bookings_update ON public.room_bookings FOR UPDATE TO authenticated USING (((booked_by IN ( SELECT employees.id
   FROM public.employees
  WHERE ((lower(COALESCE(employees.email, ''::text)) = lower((auth.jwt() ->> 'email'::text))) OR (regexp_replace(COALESCE(employees.phone, ''::text), '\D'::text, ''::text, 'g'::text) = regexp_replace(replace(replace(COALESCE((auth.jwt() ->> 'email'::text), ''::text), '@phone.hrmsystem.local'::text, ''::text), 'phone_'::text, ''::text), '\D'::text, ''::text, 'g'::text))))) OR public.is_super_admin() OR (EXISTS ( SELECT 1
   FROM (public.user_role_assignments ura
     JOIN public.app_roles ar ON ((ar.id = ura.role_id)))
  WHERE ((ura.user_id = auth.uid()) AND ((ar.is_admin = true) OR (ar.allowed_modules @> '{*}'::text[]) OR (ar.meeting_rooms_approve = true) OR (ar.name = ANY (ARRAY['HR Manager'::text, 'Super Admin'::text, 'Admin'::text])))))))) WITH CHECK (true);


--
-- Name: schedule_template_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.schedule_template_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: schedule_templates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.schedule_templates ENABLE ROW LEVEL SECURITY;

--
-- Name: shift_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.shift_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: shifts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;

--
-- Name: system_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: task_activities; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.task_activities ENABLE ROW LEVEL SECURITY;

--
-- Name: tasks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: telegram_attendance_alerts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.telegram_attendance_alerts ENABLE ROW LEVEL SECURITY;

--
-- Name: telegram_employee_link_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.telegram_employee_link_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: telegram_reminder_deliveries; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.telegram_reminder_deliveries ENABLE ROW LEVEL SECURITY;

--
-- Name: terminal_device_identifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.terminal_device_identifications ENABLE ROW LEVEL SECURITY;

--
-- Name: terminal_device_identifications terminal_device_identifications_service_role; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY terminal_device_identifications_service_role ON public.terminal_device_identifications TO service_role USING (true) WITH CHECK (true);


--
-- Name: time_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.time_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: time_requests time_requests_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY time_requests_delete ON public.time_requests FOR DELETE TO authenticated USING (true);


--
-- Name: time_requests time_requests_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY time_requests_insert ON public.time_requests FOR INSERT TO authenticated WITH CHECK (((deleted_at IS NULL) AND public.can_create_time_requests()));


--
-- Name: time_requests time_requests_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY time_requests_select ON public.time_requests FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: time_requests time_requests_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY time_requests_update ON public.time_requests FOR UPDATE TO authenticated USING ((deleted_at IS NULL)) WITH CHECK (true);


--
-- Name: tool_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tool_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: tool_usages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tool_usages ENABLE ROW LEVEL SECURITY;

--
-- Name: tools; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;

--
-- Name: training_courses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.training_courses ENABLE ROW LEVEL SECURITY;

--
-- Name: training_enrollments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.training_enrollments ENABLE ROW LEVEL SECURITY;

--
-- Name: unity_apps; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.unity_apps ENABLE ROW LEVEL SECURITY;

--
-- Name: user_role_assignments ura_select_own_or_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ura_select_own_or_admin ON public.user_role_assignments FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR (lower(email) = lower((auth.jwt() ->> 'email'::text))) OR public.is_super_admin() OR (public.is_branch_admin() AND (EXISTS ( SELECT 1
   FROM public.employees branch_emp
  WHERE ((branch_emp.branch_id = public.get_my_branch_id()) AND (branch_emp.deleted_at IS NULL) AND (((branch_emp.email IS NOT NULL) AND (TRIM(BOTH FROM branch_emp.email) <> ''::text) AND (lower(TRIM(BOTH FROM branch_emp.email)) = lower(TRIM(BOTH FROM user_role_assignments.email)))) OR ((length(regexp_replace(COALESCE(branch_emp.phone, ''::text), '\D'::text, ''::text, 'g'::text)) >= 6) AND (length(regexp_replace(COALESCE(split_part(user_role_assignments.email, '@'::text, 1), ''::text), '\D'::text, ''::text, 'g'::text)) >= 6) AND ((regexp_replace(split_part(user_role_assignments.email, '@'::text, 1), '\D'::text, ''::text, 'g'::text) = regexp_replace(branch_emp.phone, '\D'::text, ''::text, 'g'::text)) OR ((user_role_assignments.email ~~ '%@phone.hrmsystem.local'::text) AND ((regexp_replace(split_part(user_role_assignments.email, '@'::text, 1), '\D'::text, ''::text, 'g'::text) ~~ concat('%', regexp_replace(branch_emp.phone, '\D'::text, ''::text, 'g'::text))) OR (regexp_replace(branch_emp.phone, '\D'::text, ''::text, 'g'::text) ~~ concat('%', regexp_replace(split_part(user_role_assignments.email, '@'::text, 1), '\D'::text, ''::text, 'g'::text))))))))))))));


--
-- Name: user_role_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_role_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: user_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: warning_types; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.warning_types ENABLE ROW LEVEL SECURITY;

--
-- Name: webauthn_challenges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.webauthn_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: webauthn_credentials; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.webauthn_credentials ENABLE ROW LEVEL SECURITY;

--
-- Name: work_locations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.work_locations ENABLE ROW LEVEL SECURITY;

--
-- Name: work_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.work_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: working_outside; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.working_outside ENABLE ROW LEVEL SECURITY;

--
-- Name: working_outside working_outside_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY working_outside_delete ON public.working_outside FOR DELETE TO authenticated USING (true);


--
-- Name: working_outside working_outside_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY working_outside_insert ON public.working_outside FOR INSERT TO authenticated WITH CHECK ((deleted_at IS NULL));


--
-- Name: working_outside working_outside_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY working_outside_select ON public.working_outside FOR SELECT TO authenticated USING ((deleted_at IS NULL));


--
-- Name: working_outside working_outside_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY working_outside_update ON public.working_outside FOR UPDATE TO authenticated USING ((deleted_at IS NULL)) WITH CHECK (true);


--
-- Name: SCHEMA auth; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA auth TO rbac_api;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO rbac_api;


--
-- Name: FUNCTION jwt(); Type: ACL; Schema: auth; Owner: -
--

GRANT ALL ON FUNCTION auth.jwt() TO rbac_api;


--
-- Name: FUNCTION uid(); Type: ACL; Schema: auth; Owner: -
--

GRANT ALL ON FUNCTION auth.uid() TO rbac_api;


--
-- Name: FUNCTION can_approve_leave(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.can_approve_leave() TO authenticated;


--
-- Name: FUNCTION can_create_time_requests(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.can_create_time_requests() FROM PUBLIC;
GRANT ALL ON FUNCTION public.can_create_time_requests() TO authenticated;


--
-- Name: FUNCTION can_manage_holiday_types(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.can_manage_holiday_types() TO authenticated;


--
-- Name: FUNCTION get_my_branch_id(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.get_my_branch_id() TO authenticated;


--
-- Name: FUNCTION get_user_account_status(emails text[]); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.get_user_account_status(emails text[]) TO authenticated;


--
-- Name: FUNCTION is_branch_admin(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.is_branch_admin() TO authenticated;


--
-- Name: FUNCTION is_global_admin(p_user_id text, p_email text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.is_global_admin(p_user_id text, p_email text) TO authenticated;
GRANT ALL ON FUNCTION public.is_global_admin(p_user_id text, p_email text) TO service_role;


--
-- Name: FUNCTION my_employee_id(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.my_employee_id() TO authenticated;


--
-- Name: FUNCTION rbac_caller_branch_id(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.rbac_caller_branch_id() TO rbac_api;


--
-- Name: TABLE app_roles; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.app_roles TO rbac_api;


--
-- Name: FUNCTION rbac_caller_role(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.rbac_caller_role() TO rbac_api;


--
-- Name: FUNCTION rbac_email_in_caller_branch(p_email text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.rbac_email_in_caller_branch(p_email text) TO rbac_api;


--
-- Name: FUNCTION rbac_is_branch_admin(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.rbac_is_branch_admin() TO rbac_api;


--
-- Name: FUNCTION rbac_is_global_admin(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.rbac_is_global_admin() TO rbac_api;


--
-- Name: FUNCTION rbac_is_role_manager(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.rbac_is_role_manager() TO rbac_api;


--
-- Name: FUNCTION rbac_role_is_locked(p_role_id bigint); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.rbac_role_is_locked(p_role_id bigint) TO rbac_api;


--
-- Name: FUNCTION update_role_permissions(p_role_id bigint, p_grants jsonb, p_revokes jsonb, p_actor_user_id text, p_actor_email text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.update_role_permissions(p_role_id bigint, p_grants jsonb, p_revokes jsonb, p_actor_user_id text, p_actor_email text) TO authenticated;
GRANT ALL ON FUNCTION public.update_role_permissions(p_role_id bigint, p_grants jsonb, p_revokes jsonb, p_actor_user_id text, p_actor_email text) TO service_role;
GRANT ALL ON FUNCTION public.update_role_permissions(p_role_id bigint, p_grants jsonb, p_revokes jsonb, p_actor_user_id text, p_actor_email text) TO rbac_api;


--
-- Name: SEQUENCE app_roles_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT USAGE ON SEQUENCE public.app_roles_id_seq TO rbac_api;


--
-- Name: TABLE audit_logs; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.audit_logs TO anon;
GRANT ALL ON TABLE public.audit_logs TO authenticated;
GRANT ALL ON TABLE public.audit_logs TO service_role;
GRANT SELECT,INSERT ON TABLE public.audit_logs TO rbac_api;


--
-- Name: TABLE employee_movements; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.employee_movements TO anon;
GRANT ALL ON TABLE public.employee_movements TO authenticated;
GRANT ALL ON TABLE public.employee_movements TO service_role;


--
-- Name: TABLE holiday_types; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.holiday_types TO authenticated;


--
-- Name: TABLE missions; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.missions TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.missions TO service_role;


--
-- Name: TABLE password_reset_requests; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,UPDATE ON TABLE public.password_reset_requests TO rbac_api;


--
-- Name: TABLE positions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.positions TO anon;
GRANT ALL ON TABLE public.positions TO authenticated;
GRANT ALL ON TABLE public.positions TO service_role;


--
-- Name: TABLE role_permissions; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.role_permissions TO authenticated;
GRANT SELECT,INSERT,DELETE ON TABLE public.role_permissions TO rbac_api;


--
-- Name: TABLE terminal_device_identifications; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.terminal_device_identifications TO service_role;


--
-- Name: TABLE time_requests; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.time_requests TO authenticated;


--
-- Name: TABLE user_role_assignments; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT ON TABLE public.user_role_assignments TO rbac_api;


--
-- Name: TABLE working_outside; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.working_outside TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.working_outside TO service_role;


--
-- PostgreSQL database dump complete
--

\unrestrict Oe2ynTaQBFHl5nGg5ZlDb1ruYxCkBrAz4XkdZzh8hdPaYDcFheJ1rV3OVfGpoCN

