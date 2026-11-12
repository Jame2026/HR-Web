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
