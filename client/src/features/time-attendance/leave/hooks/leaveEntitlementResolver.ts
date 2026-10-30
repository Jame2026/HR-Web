import type { Employee, LeaveTypePolicy } from "../types";
import { getLeaveTypeSlug } from "../services/leaveSettingsService";
import {
  isContractAllowedAL,
  calculateAnnualLeaveFromJoinDate,
} from "../utils/annualLeaveProrateUtils";

interface EntitlementResolverParams {
  employeeId: string;
  type: string;
  employees: Employee[];
  myEmployee: Employee | null;
  leaveTypePolicies: LeaveTypePolicy[];
  currentYear: number;
}

export function resolveEmployeeEntitlement({
  employeeId,
  type,
  employees,
  myEmployee,
  leaveTypePolicies,
  currentYear,
}: EntitlementResolverParams): number | null {
  const slug = getLeaveTypeSlug(type);

  if (slug === "annual") {
    const emp =
      employees.find((e) => e.id === employeeId) ||
      (myEmployee?.id === employeeId ? myEmployee : null);

    if (emp?.contract_type && !isContractAllowedAL(emp.contract_type)) {
      return 0;
    }

    const dateStr = emp?.start_date || emp?.join_date;
    if (dateStr) {
      const joinDate = new Date(dateStr);
      if (!isNaN(joinDate.getTime())) {
        const baseDays =
          emp?.annual_leave_days && emp.annual_leave_days > 0
            ? emp.annual_leave_days
            : 18;
        return calculateAnnualLeaveFromJoinDate(joinDate, currentYear, baseDays);
      }
    }

    return emp?.annual_leave_days ?? 18;
  }

  if (slug === "maternity") {
    const emp =
      employees.find((e) => e.id === employeeId) ||
      (myEmployee?.id === employeeId ? myEmployee : null);
    if (emp?.gender?.toLowerCase() === "male") return 0;
    const policy = leaveTypePolicies.find(
      (p) => getLeaveTypeSlug(p.type) === "maternity"
    );
    return policy?.default_days && policy.default_days > 0
      ? policy.default_days
      : 90;
  }

  if (slug === "paternity") {
    const emp =
      employees.find((e) => e.id === employeeId) ||
      (myEmployee?.id === employeeId ? myEmployee : null);
    if (emp?.gender?.toLowerCase() === "female") return 0;
    const policy = leaveTypePolicies.find(
      (p) => getLeaveTypeSlug(p.type) === "paternity"
    );
    return policy?.default_days && policy.default_days > 0
      ? policy.default_days
      : 3;
  }

  if (slug === "sick") {
    const policy = leaveTypePolicies.find(
      (p) => getLeaveTypeSlug(p.type) === "sick"
    );
    return policy?.default_days && policy.default_days > 0
      ? policy.default_days
      : 30;
  }

  if (slug === "special") {
    const policy = leaveTypePolicies.find(
      (p) => getLeaveTypeSlug(p.type) === "special"
    );
    return policy?.default_days && policy.default_days > 0
      ? policy.default_days
      : 7;
  }

  if (slug === "bereavement") {
    const policy = leaveTypePolicies.find(
      (p) => getLeaveTypeSlug(p.type) === "bereavement"
    );
    return policy?.default_days && policy.default_days > 0
      ? policy.default_days
      : 3;
  }

  if (slug === "study") {
    const policy = leaveTypePolicies.find(
      (p) => getLeaveTypeSlug(p.type) === "study"
    );
    return policy?.default_days && policy.default_days > 0
      ? policy.default_days
      : 5;
  }

  if (slug === "compensatory") {
    const policy = leaveTypePolicies.find(
      (p) => getLeaveTypeSlug(p.type) === "compensatory"
    );
    return policy?.default_days != null ? policy.default_days : 0;
  }

  if (slug === "unpaid") {
    return 0;
  }

  const policy = leaveTypePolicies.find(
    (p) =>
      getLeaveTypeSlug(p.type) === slug ||
      p.type.toLowerCase() === type.toLowerCase()
  );
  if (policy?.is_unpaid) return null;
  return policy?.default_days != null ? policy.default_days : 0;
}

