import { api } from "@/shared/lib/apiClient";
import {
  type LeaveApprovalFlowGroup,
} from "./leaveApprovalGroupTypes";

export * from "./leaveApprovalGroupTypes";
export * from "./leaveApprovalTableStepService";

let groupsCache: LeaveApprovalFlowGroup[] = [];

export function getLeaveApprovalGroups(): LeaveApprovalFlowGroup[] {
  return groupsCache;
}

export function saveLeaveApprovalGroups(groups: LeaveApprovalFlowGroup[]): boolean {
  groupsCache = groups.filter((group) => group.id !== "group-ckop-area-2" && group.flowName?.toLowerCase() !== "ckop_area 2");
  window.dispatchEvent(new CustomEvent("leave_approval_groups_updated", { detail: groupsCache }));
  return true;
}

export async function saveLeaveApprovalGroup(group: LeaveApprovalFlowGroup): Promise<boolean> {
  if (!(await saveLeaveApprovalGroupToDb(group))) return false;
  const all = getLeaveApprovalGroups();
  const index = all.findIndex((g) => g.id === group.id);
  const now = new Date().toISOString();
  let updated: LeaveApprovalFlowGroup[];
  if (index >= 0) {
    updated = all.map((g) => (g.id === group.id ? { ...group, updatedAt: now } : g));
  } else {
    updated = [...all, { ...group, createdAt: now, updatedAt: now }];
  }
  saveLeaveApprovalGroups(updated);
  return true;
}

export async function deleteLeaveApprovalGroup(groupId: string): Promise<boolean> {
  if (!(await deleteLeaveApprovalGroupFromDb(groupId))) return false;
  const all = getLeaveApprovalGroups();
  const updated = all.filter((g) => g.id !== groupId);
  saveLeaveApprovalGroups(updated);
  return true;
}

export async function fetchLeaveApprovalGroupsFromDb(): Promise<LeaveApprovalFlowGroup[]> {
  try {
    const data = await api.get<any[]>("/reference/leave-approval-groups");
    if (data) {
      const groups: LeaveApprovalFlowGroup[] = data
        .filter((d: any) => d.id !== "group-ckop-area-2" && d.flow_name?.toLowerCase() !== "ckop_area 2")
        .map((d: any) => ({
          id: d.id,
          flowName: d.flow_name,
          sortOrder: d.sort_order ?? 15,
          businessUnit: d.business_units || [],
          site: d.sites || [],
          department: d.departments || [],
          position: d.positions || [],
          designation: d.positions || [],
          employeeType: d.employee_types || [],
          steps: Array.isArray(d.steps) ? d.steps : [],
          createdAt: d.created_at,
          updatedAt: d.updated_at,
        }));

      saveLeaveApprovalGroups(groups);
      return groups;
    }
  } catch (err) {
    console.warn("Failed to fetch leave approval groups from database:", err);
  }
  return [];
}

export async function saveLeaveApprovalGroupToDb(group: LeaveApprovalFlowGroup): Promise<boolean> {
  try {
    const payload = {
      id: group.id || `group-${Date.now()}`,
      flow_name: group.flowName,
      sort_order: group.sortOrder ?? 15,
      business_units: group.businessUnit || [],
      sites: group.site || [],
      departments: group.department || [],
      positions: group.position || group.designation || [],
      employee_types: group.employeeType || [],
      steps: group.steps || [],
      updated_at: new Date().toISOString(),
    };

    await api.put("/reference/leave-approval-groups", payload);
    return true;
  } catch (err) {
    console.error("Exception saving leave_approval_groups:", err);
    return false;
  }
}

export async function deleteLeaveApprovalGroupFromDb(groupId: string): Promise<boolean> {
  try {
    await api.delete(`/reference/leave-approval-groups/${groupId}`);
    return true;
  } catch (err) {
    console.error("Exception deleting leave_approval_groups:", err);
    return false;
  }
}
