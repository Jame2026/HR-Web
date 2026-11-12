-- Match the application's role categories and attendance module access.
CREATE OR REPLACE FUNCTION public.can_create_time_requests()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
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

REVOKE ALL ON FUNCTION public.can_create_time_requests() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_create_time_requests() TO authenticated;

DROP POLICY IF EXISTS "time_requests_insert" ON public.time_requests;
CREATE POLICY "time_requests_insert" ON public.time_requests
  FOR INSERT TO authenticated
  WITH CHECK (deleted_at IS NULL AND public.can_create_time_requests());

NOTIFY pgrst, 'reload schema';
