import type { LeaveRequest } from "../types";
import { isEmployeeHrReviewer } from "../services/leaveHrReviewerService";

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
  isBranchAdmin,
  canApproveLeave,
  hasRoleApprovalAccess,
}: CanCancelLeaveOptions): boolean {
  if (request.status !== "pending" && request.status !== "approved") {
    return false;
  }

  const isOwn = myEmployeeId ? request.employee_id === myEmployeeId : false;
  if (isOwn) return true;

  const isReviewer = Boolean(
    isSuperAdmin ||
    isBranchAdmin ||
    canApproveLeave ||
    hasRoleApprovalAccess ||
    isEmployeeHrReviewer(myEmployeeId) ||
    (myEmployeeId && (
      request.employees?.reports_to === myEmployeeId ||
      (request.employees as any)?.head_of_department_id === myEmployeeId
    ))
  );

  return isReviewer;
}
