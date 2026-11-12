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
