import { useMemo } from "react";
import type { Employee } from "../types";

interface AttendancePermissionsParams {
  role: any;
  isAdmin: boolean;
  permsCanEdit: boolean;
  isReadOnly: boolean;
  isLineManager: boolean;
  isSuperAdmin: boolean;
  isBranchAdmin: boolean;
  isPartnerBranchBlocked: boolean;
  can: (module: string) => boolean;
  currentEmp?: { role?: string; id?: string } | null;
  myEmpRole?: string;
}

export function useAttendancePermissions(params: AttendancePermissionsParams) {
  const {
    role,
    isAdmin,
    permsCanEdit,
    isReadOnly,
    isLineManager,
    isSuperAdmin,
    isBranchAdmin,
    isPartnerBranchBlocked,
    can,
    currentEmp,
    myEmpRole,
  } = params;

  const roleName = (role?.name || "").toLowerCase();
  const canViewAllBranches = isSuperAdmin || !!role?.attendance_view_all_employees;

  const isRoleOrTitleManager = useMemo(() => {
    const rName = (role?.name || "").trim().toLowerCase();
    if (rName === "employee" || rName === "staff" || rName === "user") return false;
    const empTitle = (currentEmp?.role || "").trim().toLowerCase();
    if (empTitle === "employee" || empTitle === "staff") return false;
    return (
      isLineManager ||
      /manager|lead|director|chief|president|head\b/i.test(rName) ||
      /manager|lead|director|supervisor|head\b/i.test(empTitle)
    );
  }, [role?.name, currentEmp?.role, isLineManager]);

  const isSuperOrAdminOrManager =
    isSuperAdmin ||
    isAdmin ||
    isBranchAdmin ||
    role?.is_admin ||
    role?.allowed_modules?.includes("*") ||
    isRoleOrTitleManager;

  const isLeader = isSuperOrAdminOrManager && (!isPartnerBranchBlocked || canViewAllBranches);
  const canManage = permsCanEdit && !isReadOnly && isLeader;
  const canViewAll = isLeader;

  const isManager = useMemo(() => {
    const rName = (role?.name || "").trim().toLowerCase();
    if (rName === "employee" || rName === "staff" || rName === "user") return false;
    const myRole = (myEmpRole || currentEmp?.role || "").trim().toLowerCase();
    if (myRole === "employee" || myRole === "staff") return false;
    return isRoleOrTitleManager || /manager|lead|director|supervisor|head\b/i.test(myRole);
  }, [isRoleOrTitleManager, role?.name, myEmpRole, currentEmp?.role]);

  const canAccessOvertime = useMemo(() => {
    if (isPartnerBranchBlocked) return false;
    if (isSuperAdmin || isAdmin || role?.is_admin || role?.allowed_modules?.includes("*")) return true;
    if (isBranchAdmin || /(branch|bu)\s*.*admin/i.test(roleName) || /(branch|bu)\s*ceo/i.test(roleName)) return true;
    if (role?.allowed_modules?.includes("overtime") || can("overtime")) return true;
    return isManager;
  }, [isPartnerBranchBlocked, isSuperAdmin, isAdmin, role, isBranchAdmin, roleName, can, isManager]);

  const canManageOvertimeSettings = useMemo(() => {
    return (
      isSuperAdmin ||
      isAdmin ||
      isBranchAdmin ||
      /admin|ceo|director|head|hr\s*manager|chief|president/i.test(roleName)
    );
  }, [isSuperAdmin, isAdmin, isBranchAdmin, roleName]);

  return {
    isLeader,
    canManage,
    canViewAll,
    canViewAllBranches,
    canAccessOvertime,
    canManageOvertimeSettings,
  };
}
