import type { LeaveRequest } from "../types";

export interface CanCancelLeaveOptions {
  request: LeaveRequest;
  myEmployeeId?: string;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  canApproveLeave?: boolean;
  hasRoleApprovalAccess?: boolean;
}

/**
 * Only the employee who created the request may cancel it, and only while it
 * is still pending. Approvers and administrators do not cancel on the
 * employee's behalf.
 */
export function canUserCancelLeaveRequest({
  request,
  myEmployeeId,
}: CanCancelLeaveOptions): boolean {
  if (request.status !== "pending") {
    return false;
  }
  return Boolean(myEmployeeId && request.employee_id === myEmployeeId);
}
