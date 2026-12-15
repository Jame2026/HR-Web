import { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import {
  fetchLeaveApprovalGroupsFromDb,
  getLeaveApprovalGroups,
  type LeaveApprovalFlowGroup,
} from "../../services/leaveApprovalGroupService";

export interface DepartmentSettingItem {
  id: string;
  name: string;
  head_of_department_name?: string | null;
  head_of_department_id?: string | null;
}

export function useApproverContextData() {
  const [dbDepartments, setDbDepartments] = useState<DepartmentSettingItem[]>([]);
  const [configuredHrIds, setConfiguredHrIds] = useState<string[]>([]);
  const [approvalGroups, setApprovalGroups] = useState<LeaveApprovalFlowGroup[]>(() => getLeaveApprovalGroups());

  useEffect(() => {
    let cancelled = false;
    const loadContext = async () => {
      try {
        const [departments, reviewerSetting, groups] = await Promise.all([
          api.get<DepartmentSettingItem[]>("/reference/departments"),
          api.get<string | null>("/reference/leave-hr-reviewers"),
          fetchLeaveApprovalGroupsFromDb(),
        ]);
        if (cancelled) return;
        setDbDepartments(departments);
        setApprovalGroups(groups);
        if (reviewerSetting) {
          try {
            const parsed: unknown = JSON.parse(reviewerSetting);
            setConfiguredHrIds(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []);
          } catch {
            setConfiguredHrIds(reviewerSetting.split(",").map((id) => id.trim()).filter(Boolean));
          }
        } else {
          setConfiguredHrIds([]);
        }
      } catch (error) {
        console.error("Failed to load leave approver context:", error);
      }
    };
    void loadContext();
    const handleHrUpdate = () => void loadContext();
    const handleGroupUpdate = () => setApprovalGroups(getLeaveApprovalGroups());
    window.addEventListener("leave_hr_reviewer_updated", handleHrUpdate);
    window.addEventListener("leave_approval_groups_updated", handleGroupUpdate);
    return () => {
      cancelled = true;
      window.removeEventListener("leave_hr_reviewer_updated", handleHrUpdate);
      window.removeEventListener("leave_approval_groups_updated", handleGroupUpdate);
    };
  }, []);

  const [configuredHrEmployees, setConfiguredHrEmployees] = useState<any[]>([]);

  useEffect(() => {
    if (configuredHrIds.length === 0) {
      setConfiguredHrEmployees([]);
      return;
    }
    let cancelled = false;
    api.get<any[]>("/employees/approval-options")
      .then((employees) => {
        if (!cancelled) setConfiguredHrEmployees(employees.filter((employee) => configuredHrIds.includes(employee.id)));
      })
      .catch((error) => console.error("Failed to load configured leave approvers:", error));
    return () => { cancelled = true; };
  }, [configuredHrIds]);

  return {
    dbDepartments,
    approvalGroups,
    configuredHrIds,
    configuredHrEmployees,
    configuredHrId: configuredHrIds[0] || "",
  };
}
