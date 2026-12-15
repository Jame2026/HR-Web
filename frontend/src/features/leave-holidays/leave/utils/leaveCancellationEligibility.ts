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
 * The employee who created the request may cancel it while it is pending.
 * Approvers void pending requests from the row menu instead (canAct), which
 * uses the same cancel action with a required reason.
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
