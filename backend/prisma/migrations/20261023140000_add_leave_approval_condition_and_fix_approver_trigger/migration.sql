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
