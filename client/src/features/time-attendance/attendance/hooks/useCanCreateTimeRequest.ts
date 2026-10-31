import { usePermissions } from "@/hooks/usePermissions";

export function useCanCreateTimeRequest(): boolean {
  const { role, loading, isEmployee, isAdmin, isSuperAdmin, isLineManager, can } = usePermissions();

  return !loading && !!role && !isEmployee &&
    (isSuperAdmin || ((isAdmin || isLineManager) && can("attendance")));
}
