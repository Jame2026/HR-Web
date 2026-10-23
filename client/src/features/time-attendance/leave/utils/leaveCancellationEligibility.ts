import type { LeaveRequest } from "../types";

export interface CanCancelLeaveOptions {
  request: LeaveRequest;
  myEmployeeId?: string;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  canApproveLeave?: boolean;
  hasRoleApprovalAccess?: boolean;
}

export function canUserCancelLeaveRequest({
  request,
  myEmployeeId,
  isSuperAdmin,
}: CanCancelLeaveOptions): boolean {
  if (request.status !== "pending" && request.status !== "approved") {
    return false;
  }

  const isOwn = myEmployeeId ? request.employee_id === myEmployeeId : false;
  
  // Only the creator (the employee who requested the leave) and superadmin can cancel
  return Boolean(isOwn || isSuperAdmin);
}
