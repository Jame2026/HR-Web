import type { LeaveRequest } from "../types";

export type ApplicantTier = "bu_admin" | "manager" | "employee";

export function getApplicantTier(
  employee?: { role?: string | null; reports_to?: string | null } | null,
  isDirectHr?: boolean
): ApplicantTier {
  if (isDirectHr) return "bu_admin";
  const role = (employee?.role || "").toLowerCase();
  if (
    role.includes("ceo") ||
    role.includes("bu admin") ||
    role.includes("be admin") ||
    role.includes("branch admin") ||
    role.includes("super admin") ||
    role.includes("superadmin") ||
    (role.includes("bu") && (role.includes("admin") || role.includes("ceo"))) ||
    (role.includes("branch") && (role.includes("admin") || role.includes("ceo")))
  ) {
    return "bu_admin";
  }
  if (
    role.includes("manager") ||
    role.includes("supervisor") ||
    role.includes("lead") ||
    role.includes("director") ||
    role.includes("head")
  ) {
    return "manager";
  }
  return "employee";
}

export function getRequestTier(request: LeaveRequest): ApplicantTier {
  const reason = request.reason || "";
  if (
    reason.includes("[Stage: Final Approved by HR Division") &&
    !reason.includes("[Stage: Manager Endorsed") &&
    !reason.includes("[Stage: BU Admin Endorsed")
  ) {
    return "bu_admin";
  }
  return getApplicantTier(request.employees);
}
