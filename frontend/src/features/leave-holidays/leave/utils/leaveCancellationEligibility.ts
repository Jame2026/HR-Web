import type { LeaveRequest } from "../types";

export function canVoidLeaveRequest(request: LeaveRequest, myEmployeeId?: string, isSuperAdmin = false): boolean {
  if (request.status !== "pending" || request.employee_id === myEmployeeId) return false;
  if (isSuperAdmin) return true;
  if (!myEmployeeId) return false;
  return request.employees?.reports_to === myEmployeeId
    || request.employees?.head_of_department_id === myEmployeeId;
}
