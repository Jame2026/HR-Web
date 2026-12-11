import { usePermissions } from "@/features/auth";

/**
 * Allow creation for super admins and attendance-enabled admins/managers after permissions load.
 */
export function useCanCreateTimeRequest(): boolean {
  const { role, loading, isEmployee, isAdmin, isSuperAdmin, isLineManager, can } = usePermissions();

  return !loading && !!role && !isEmployee &&
    (isSuperAdmin || ((isAdmin || isLineManager) && can("attendance")));
}
