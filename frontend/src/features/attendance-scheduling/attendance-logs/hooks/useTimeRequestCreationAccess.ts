import { usePermissions } from "@/features/auth";

export function useTimeRequestCreationAccess(employee: { id: string; branch_id?: string | null } | null) {
  const { role, loading, isEmployee } = usePermissions();
  const canCreateDirect = !loading && role?.is_admin === true && role.branch_id === null;
  const allowedModules = role?.allowed_modules ?? [];
  const hasAttendanceAccess = role?.is_admin === true ||
    allowedModules.some(module => module === "*" || module === "attendance" || module.startsWith("attendance:"));
  const canCreateForMember = canCreateDirect || (!loading && !isEmployee &&
    hasAttendanceAccess && Boolean(role?.branch_id ?? employee?.branch_id));

  return { canCreateSelf: !loading && Boolean(employee?.id), canCreateForMember, canCreateDirect };
}
