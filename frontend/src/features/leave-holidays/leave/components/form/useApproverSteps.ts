import { useMemo } from "react";
import type { Employee } from "../../types";
import { type LeaveApprovalFlowGroup, type LeaveApprovalFlowStep } from "../../services/leaveApprovalGroupService";
import { getLeaveEmployeeName } from "../../utils/leaveDisplayUtils";
import { useApproverContextData } from "./useApproverContextData";

interface Props {
  selectedEmployee?: Employee | null;
  supervisorName?: string;
  headOfDepartmentName?: string;
  hrApprovers?: Employee[];
  isDirectHrApproval?: boolean;
  employees?: Employee[];
}

function matchesPolicyScope(values: string[] | undefined, actual: string | null | undefined): boolean {
  if (!values?.length || values.some((value) => value.trim().toLowerCase() === "all")) return true;
  if (!actual) return false;
  const normalized = actual.trim().toLowerCase();
  return values.some((value) => value.trim().toLowerCase() === normalized);
}

function selectPolicyGroupForEmployee(
  groups: LeaveApprovalFlowGroup[],
  employee?: Employee | null
): LeaveApprovalFlowGroup | null {
  if (!employee || !groups.length) return null;
  const matching = groups
    .filter(
      (group) =>
        matchesPolicyScope(group.businessUnit, employee.bu_full_name) &&
        matchesPolicyScope(group.site, employee.site) &&
        matchesPolicyScope(group.department, employee.department) &&
        matchesPolicyScope(group.position, employee.position) &&
        matchesPolicyScope(group.employeeType, employee.employment_type)
    )
    .sort((a, b) => (a.sortOrder ?? 15) - (b.sortOrder ?? 15));
  return matching[0] ?? null;
}

export function useApproverSteps({
  selectedEmployee,
  supervisorName: propSupervisor = "",
  headOfDepartmentName: propHod = "",
  hrApprovers = [],
  employees = [],
}: Props) {
  const { dbDepartments, approvalGroups, configuredHrIds, configuredHrEmployees } = useApproverContextData();

  const buName = selectedEmployee?.bu_full_name || selectedEmployee?.branches?.name || selectedEmployee?.code_bu || "";
  const branchId = selectedEmployee?.branch_id;

  const matchedPolicyGroup = useMemo(
    () => selectPolicyGroupForEmployee(approvalGroups, selectedEmployee),
    [approvalGroups, selectedEmployee]
  );

  const activeCondition: "OR" | "AND" = useMemo(() => {
    const empCondition = (selectedEmployee?.leave_approval_condition || "").trim().toUpperCase();
    if (empCondition === "AND") return "AND";
    const decisionSteps = (matchedPolicyGroup?.steps || []).filter(
      (step) => step.approvalCondition !== "CC" && step.conditionPrefix !== "CC"
    );
    const hasSupStep = decisionSteps.some((step) =>
      ["line supervisor", "supervisor", "manager"].includes((step.flowType || "").toLowerCase())
    );
    const hodStep = decisionSteps.find((step) => (step.flowType || "").toLowerCase() === "head of department");
    const hodOperator = hodStep ? (hodStep.conditionPrefix || hodStep.approvalCondition || "AND").toUpperCase() : "";
    if (hasSupStep && hodStep && hodOperator === "AND") return "AND";
    return "OR";
  }, [selectedEmployee?.leave_approval_condition, matchedPolicyGroup]);

  const { steps, matchedGroupName, hasBoth, hasSupervisor, hasHod, resolvedSupervisor, resolvedHod } = useMemo(() => {
    let supName = (propSupervisor || "").trim();
    if (supName === "—" || supName === "---" || supName.toLowerCase() === "none") supName = "";

    let hodName = (propHod || "").trim();
    if (hodName === "—" || hodName === "---" || hodName.toLowerCase() === "none") hodName = "";
    if (!hodName && selectedEmployee?.department) {
      const empDept = selectedEmployee.department.trim().toLowerCase();
      const matchedDept = dbDepartments.find((d) => d.name?.trim().toLowerCase() === empDept);
      if (matchedDept?.head_of_department_name?.trim()) {
        const dName = matchedDept.head_of_department_name.trim();
        if (dName && dName !== "—" && dName !== "---" && dName.toLowerCase() !== "none") {
          hodName = dName;
        }
      }
    }

    const supEmp = employees.find((e) => {
      if (!e) return false;
      if (selectedEmployee?.reports_to && (e.id === selectedEmployee.reports_to || e.employee_id === selectedEmployee.reports_to)) return true;
      if (supName) {
        const empName = getLeaveEmployeeName(e).trim().toLowerCase();
        if (empName === supName.toLowerCase()) return true;
        const khName = `${e.last_name || ""} ${e.first_name || ""}`.trim().toLowerCase();
        const enName = `${e.first_name || ""} ${e.last_name || ""}`.trim().toLowerCase();
        return khName === supName.toLowerCase() || enName === supName.toLowerCase();
      }
      return false;
    });

    if (supEmp && !supName) supName = getLeaveEmployeeName(supEmp);
    const supAvatar = supEmp?.avatar_url || null;
    const supPosition = supEmp?.position || supEmp?.role || (supName ? "Line Supervisor" : null);

    const hodEmp = employees.find((e) => {
      if (!e) return false;
      if (selectedEmployee?.head_of_department_id && (e.id === selectedEmployee.head_of_department_id || e.employee_id === selectedEmployee.head_of_department_id)) return true;
      if (hodName) {
        const empName = getLeaveEmployeeName(e).trim().toLowerCase();
        if (empName === hodName.toLowerCase()) return true;
        const khName = `${e.last_name || ""} ${e.first_name || ""}`.trim().toLowerCase();
        const enName = `${e.first_name || ""} ${e.last_name || ""}`.trim().toLowerCase();
        return khName === hodName.toLowerCase() || enName === hodName.toLowerCase();
      }
      return false;
    });

    if (hodEmp && !hodName) hodName = getLeaveEmployeeName(hodEmp);
    const hodAvatar = hodEmp?.avatar_url || null;
    const hodPosition = hodEmp?.position || hodEmp?.role || (hodName ? "Head of Department" : null);

    // Resolve HR Reviewers (strictly from Leave Settings configuration)
    let resolvedHrList: Employee[] = [];
    if (configuredHrIds.length > 0) {
      resolvedHrList = configuredHrIds
        .map((id) => {
          return (
            configuredHrEmployees.find((e) => e && (e.id === id || e.employee_code === id)) ||
            employees.find((e) => e && (e.id === id || e.employee_code === id))
          );
        })
        .filter(Boolean) as Employee[];
    }

    if (resolvedHrList.length === 0 && configuredHrIds.length === 0) {
      const buEmployees = employees.filter((e) => e && (e.branch_id === branchId || (buName && e.bu_full_name?.includes(buName))));
      const buHr = buEmployees.find((e) => e.id !== selectedEmployee?.id && `${e.department || ""} ${e.position || ""} ${e.role || ""}`.toLowerCase().includes("hr"));
      const fallbackHr = buHr || hrApprovers.find((h) => h.id !== selectedEmployee?.id);
      if (fallbackHr) resolvedHrList = [fallbackHr];
    }

    const hasSup = Boolean(supName);
    const hasDeptHead = Boolean(hodName && hodName.toLowerCase() !== supName.toLowerCase());
    const both = hasSup && hasDeptHead;

    const primarySteps: LeaveApprovalFlowStep[] = [];
    if (both) {
      const isAnd = activeCondition === "AND";
      primarySteps.push(
        { id: "step-1", conditionPrefix: "", approvalCondition: "AND", flowTitle: isAnd ? "Checking" : "Notified to", flowType: "Supervisor", description: supName, avatarUrl: supAvatar, position: supPosition, condition: ">=0", step: 1, displayInPrint: true },
        { id: "step-2", conditionPrefix: isAnd ? "AND" : "OR", approvalCondition: isAnd ? "AND" : "OR", flowTitle: isAnd ? "Approved" : "Notified to", flowType: "Head of Department", description: hodName, avatarUrl: hodAvatar, position: hodPosition, condition: ">=0", step: 2, displayInPrint: true }
      );
    } else if (hasSup) {
      primarySteps.push({ id: "step-1", conditionPrefix: "", approvalCondition: "AND", flowTitle: "Notified to", flowType: "Supervisor", description: supName, avatarUrl: supAvatar, position: supPosition, condition: ">=0", step: 1, displayInPrint: true });
    } else if (hasDeptHead) {
      primarySteps.push({ id: "step-1", conditionPrefix: "", approvalCondition: "AND", flowTitle: "Notified to", flowType: "Head of Department", description: hodName, avatarUrl: hodAvatar, position: hodPosition, condition: ">=0", step: 1, displayInPrint: true });
    }

    // CC Steps for HR Reviewers (strictly CC to HR Division and Department)
    const baseStep = primarySteps.length + 1;
    const hrSteps: LeaveApprovalFlowStep[] = resolvedHrList.length > 0
      ? resolvedHrList.map((hr, idx) => ({
          id: `step-hr-${hr.id || idx}`,
          conditionPrefix: "CC",
          approvalCondition: "AND",
          flowTitle: "Notified to",
          flowType: "HR Department",
          description: getLeaveEmployeeName(hr),
          avatarUrl: hr.avatar_url || null,
          position: hr.position || hr.role || "HR Division and Department",
          condition: ">=0",
          step: baseStep + idx,
          displayInPrint: true,
        }))
      : [
          {
            id: "step-hr-default",
            conditionPrefix: "CC",
            approvalCondition: "AND",
            flowTitle: "Notified to",
            flowType: "HR Department",
            description: "HR Department",
            avatarUrl: null,
            position: "HR Division and Department",
            condition: ">=0",
            step: baseStep,
            displayInPrint: true,
          },
        ];

    const groupLabel = both
      ? activeCondition === "OR" ? "Dual Approver Flow (OR - Either Approves)" : "Dual Approver Flow (AND - 2-Step Sequential)"
      : hasSup ? "Supervisor Flow (Single Step + CC to HR)" : "Standard HR Flow";

    return {
      matchedGroupName: groupLabel,
      hasBoth: both,
      hasSupervisor: hasSup,
      hasHod: hasDeptHead,
      resolvedSupervisor: supName,
      resolvedHod: hodName,
      steps: [...primarySteps, ...hrSteps],
    };
  }, [
    propSupervisor, propHod, employees, branchId, buName, selectedEmployee?.id,
    selectedEmployee?.department, selectedEmployee?.head_of_department_id, selectedEmployee?.reports_to,
    hrApprovers, activeCondition, dbDepartments, configuredHrIds, configuredHrEmployees
  ]);

  return {
    steps,
    matchedGroupName,
    hasBoth,
    hasSupervisor,
    hasHod,
    resolvedSupervisor,
    resolvedHod,
    buName,
    activeCondition,
  };
}
