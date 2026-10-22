import type { LeaveRequest } from "../types";
import { getStoredApproverFlow } from "../services/leaveApprovalFlowService";
import {
  getApplicantTier,
  getRequestTier,
  type ApplicantTier,
} from "./leaveApplicantTier";

export { getApplicantTier, getRequestTier, type ApplicantTier };

export function isSupervisorOrHod(myEmployeeId?: string, requestEmployee?: any): boolean {
  if (!myEmployeeId || !requestEmployee) return false;
  if (requestEmployee.reports_to && requestEmployee.reports_to === myEmployeeId) return true;
  if ((requestEmployee as any).head_of_department_id && (requestEmployee as any).head_of_department_id === myEmployeeId) return true;
  return false;
}

export function isHrApprover(actorRole: string, hasRoleApprovalAccess = false): boolean {
  const r = (actorRole || "").toLowerCase();
  return (
    hasRoleApprovalAccess ||
    r.includes("hr manager") ||
    r.includes("hr admin") ||
    r.includes("hr officer") ||
    r.includes("hr division") ||
    r.includes("super admin") ||
    r.includes("superadmin")
  );
}

export function isBuAdminApprover(
  actorRole: string,
  isBranchAdmin = false,
  isSuperAdmin = false
): boolean {
  const r = (actorRole || "").toLowerCase();
  return (
    isBranchAdmin ||
    isSuperAdmin ||
    r.includes("ceo") ||
    r.includes("bu admin") ||
    r.includes("be admin") ||
    r.includes("branch admin") ||
    r.includes("super admin") ||
    r.includes("superadmin") ||
    (r.includes("bu") && (r.includes("admin") || r.includes("ceo"))) ||
    (r.includes("branch") && (r.includes("admin") || r.includes("ceo")))
  );
}

export interface CanUserActOptions {
  request?: LeaveRequest | null;
  myEmployeeId?: string;
  myDepartment?: string;
  actorRole?: string;
  hasRoleApprovalAccess?: boolean;
  hasManagerEndorseAccess?: boolean;
  hasBuAdminEndorseAccess?: boolean;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
}

export interface CanUserActResult {
  canAct: boolean;
  actionLabel: "Approve" | "Endorse" | "BU Admin Endorse" | "HR Approve" | "";
}

export function canUserActOnRequest(opts: CanUserActOptions): CanUserActResult {
  const {
    request,
    myEmployeeId = "",
    myDepartment = "",
    actorRole = "",
    hasRoleApprovalAccess = false,
    hasBuAdminEndorseAccess = false,
    isAdmin = false,
    isSuperAdmin = false,
    isBranchAdmin = false,
  } = opts;

  if (!request || request.status !== "pending") {
    return { canAct: false, actionLabel: "" };
  }

  // Self-approval is never permitted
  if (myEmployeeId && request.employee_id === myEmployeeId) {
    return { canAct: false, actionLabel: "" };
  }

  const roleLower = (actorRole || "").toLowerCase();
  const deptLower = (myDepartment || "").toLowerCase();

  const isSuper = Boolean(
    isSuperAdmin ||
    isAdmin ||
    roleLower.includes("super admin") ||
    roleLower.includes("superadmin")
  );

  // Reviewer must be direct supervisor or head of department of requesting employee
  const isLeader = isSupervisorOrHod(myEmployeeId, request.employees);

  const isBuAdmin = Boolean(
    isSuper ||
    isBranchAdmin ||
    hasBuAdminEndorseAccess ||
    roleLower.includes("bu admin") ||
    roleLower.includes("be admin") ||
    roleLower.includes("branch admin") ||
    roleLower.includes("branch ceo") ||
    roleLower.includes("ceo")
  );

  // Check if current user is an explicitly configured approver in the BU flow
  const branchId = request.employees?.branch_id;
  const buFlow = getStoredApproverFlow(branchId);
  const isExplicitBUApprover = Boolean(
    myEmployeeId &&
    buFlow.some((step) => step.approvers.some((a) => a.id === myEmployeeId))
  );

  const hasMultiSteps = buFlow.length > 1;
  const reasonText = request.reason || "";
  const hasStep1Endorsed =
    reasonText.includes("[Stage: BU Admin Endorsed") ||
    reasonText.includes("[Stage: Manager Endorsed") ||
    reasonText.includes("[Stage: Step 1 Endorsed");

  // Step 1: Initial endorsement / approval
  // Only direct supervisor, head of department, explicit BU step 1 approver, or super admin can act
  // Reviewers from HR Reviewer (CC) CANNOT act unless the requesting employee is under their supervision or HOD
  if (!hasMultiSteps) {
    if (isLeader || isExplicitBUApprover || isSuper) {
      return { canAct: true, actionLabel: "Approve" };
    }
    return { canAct: false, actionLabel: "" };
  }

  // Multi-step BU flow: Step 1
  if (!hasStep1Endorsed) {
    const isStep1Approver = buFlow[0]?.approvers.some((a) => a.id === myEmployeeId);
    if (isLeader || isStep1Approver || isSuper) {
      return { canAct: true, actionLabel: "Endorse" };
    }
    return { canAct: false, actionLabel: "" };
  }

  // Step 2 in multi-step flow (Final sign-off after Step 1 is endorsed)
  const isStep2Approver = buFlow[1]?.approvers.some((a) => a.id === myEmployeeId);
  const isHrFinal = Boolean(
    isSuper ||
    hasRoleApprovalAccess ||
    roleLower.includes("hr manager") ||
    roleLower.includes("hr admin") ||
    deptLower.includes("hr") ||
    deptLower.includes("human resource")
  );

  if (isStep2Approver || isHrFinal || isBuAdmin) {
    return { canAct: true, actionLabel: "Approve" };
  }

  return { canAct: false, actionLabel: "" };
}
