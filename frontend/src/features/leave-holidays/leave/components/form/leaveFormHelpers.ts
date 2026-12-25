import type { Employee, LeaveFormData } from "../../types";
import { getLeaveEmployeeName } from "../../utils/leaveDisplayUtils";
import type { LeaveBalance } from "../../utils/leaveBalance";
import { findLeaveOption, type LeaveOption } from "../../utils/leaveOptions";
import { getLeaveTypeSlug, isContractTypeExcluded } from "../../services/leaveSettingsService";

export function findExceededLeaveOption(options: readonly LeaveOption[], category: string | null | undefined, days: number): LeaveOption | null {
  const option = findLeaveOption(options, category);
  return option && option.days > 0 && days > option.days ? option : null;
}

export function isAttachmentMissing(formData: LeaveFormData, requiresUpload?: boolean): boolean {
  if (!requiresUpload || !formData.start_date || !formData.end_date || !formData.reason?.trim()) return false;
  return !(formData.attachment_files?.length || formData.attachment_file || formData.attachment_url || formData.attachment_urls?.length);
}

export function getLeaveBlockReason(
  leaveType: string,
  excludedContractTypes: readonly string[] | null | undefined,
  employee: Employee | null | undefined,
  annualBalance: LeaveBalance | null
): string | null {
  if (!leaveType) return null;
  if (getLeaveTypeSlug(leaveType) === "annual" && annualBalance && !annualBalance.eligible) {
    return annualBalance.workStatus.key === "intern"
      ? "Annual leave is not available during internship."
      : "Annual leave becomes available after your probation period ends.";
  }
  return isContractTypeExcluded(excludedContractTypes, employee)
    ? "{{value0}} is not available for this employee's contract type or level."
    : null;
}

export function findLineManager(
  employees: Employee[],
  selectedEmployee: Employee | null,
  activeEmpId: string,
  myEmployee: Employee | null,
  myApproverName: string
): Employee | null {
  if (!selectedEmployee) return null;
  if (selectedEmployee.reports_to) {
    const found = employees.find((e) => e.id === selectedEmployee.reports_to);
    if (found) return found;
  }
  const supTarget = (selectedEmployee.line_manager || selectedEmployee.supervisor || "").trim().toLowerCase();
  if (supTarget && supTarget !== "—" && supTarget !== "---" && supTarget !== "none") {
    const found = employees.find((e) => {
      const eName = getLeaveEmployeeName(e).trim().toLowerCase();
      const eKhmer = `${e.last_name || ""} ${e.first_name || ""}`.trim().toLowerCase();
      const eRev = `${e.first_name || ""} ${e.last_name || ""}`.trim().toLowerCase();
      return eName === supTarget || eKhmer === supTarget || eRev === supTarget;
    });
    if (found) return found;
  }
  if (activeEmpId === myEmployee?.id && myApproverName) {
    const found = employees.find(
      (e) =>
        getLeaveEmployeeName(e).trim().toLowerCase() === myApproverName.trim().toLowerCase() ||
        `${e.last_name || ""} ${e.first_name || ""}`.trim().toLowerCase() === myApproverName.trim().toLowerCase()
    );
    if (found) return found;
  }
  return (
    employees.find(
      (e) =>
        e.id !== selectedEmployee.id &&
        (e.role?.toLowerCase().includes("manager") ||
          e.role?.toLowerCase().includes("supervisor") ||
          e.role?.toLowerCase().includes("head") ||
          e.role?.toLowerCase().includes("lead") ||
          e.role?.toLowerCase().includes("director")) &&
        (e.branch_id === selectedEmployee.branch_id ||
          (e.department && selectedEmployee.department && e.department === selectedEmployee.department))
    ) || null
  );
}
