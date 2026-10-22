import { supabase } from "@/lib/supabase";
import {
  type LeaveApprovalFlowGroup,
  STORAGE_KEY,
  DEFAULT_LEAVE_APPROVAL_GROUPS,
  DEFAULT_FIRST_FLOW_GROUP,
} from "./leaveApprovalGroupTypes";

export * from "./leaveApprovalGroupTypes";
export * from "./leaveApprovalTableStepService";

export function getLeaveApprovalGroups(): LeaveApprovalFlowGroup[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          (g: any) => g.id !== "group-ckop-area-2" && g.flowName?.toLowerCase() !== "ckop_area 2"
        );
        if (cleaned.length !== parsed.length) {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
          } catch {
            // ignore
          }
        }
        return cleaned;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_LEAVE_APPROVAL_GROUPS;
}

export function saveLeaveApprovalGroups(groups: LeaveApprovalFlowGroup[]): boolean {
  try {
    const cleaned = groups.filter(
      (g) => g.id !== "group-ckop-area-2" && g.flowName?.toLowerCase() !== "ckop_area 2"
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    window.dispatchEvent(new CustomEvent("leave_approval_groups_updated", { detail: cleaned }));
    return true;
  } catch {
    return false;
  }
}

export function saveLeaveApprovalGroup(group: LeaveApprovalFlowGroup): boolean {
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
  saveLeaveApprovalGroupToDb(group).catch(() => {});
  return true;
}

export function deleteLeaveApprovalGroup(groupId: string): boolean {
  const all = getLeaveApprovalGroups();
  const updated = all.filter((g) => g.id !== groupId);
  saveLeaveApprovalGroups(updated);
  deleteLeaveApprovalGroupFromDb(groupId).catch(() => {});
  return true;
}

export async function fetchLeaveApprovalGroupsFromDb(): Promise<LeaveApprovalFlowGroup[]> {
  try {
    const { data, error } = await supabase
      .from("leave_approval_groups")
      .select("*")
      .order("sort_order", { ascending: true });

    if (!error && data) {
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
          steps:
            Array.isArray(d.steps) && d.steps.length > 0
              ? d.steps
              : d.flow_name?.toLowerCase() === "first flow" || d.id === "group-1792143481976"
              ? DEFAULT_FIRST_FLOW_GROUP.steps
              : [],
          createdAt: d.created_at,
          updatedAt: d.updated_at,
        }));

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(groups));
      } catch {
        // ignore
      }

      return groups;
    }
  } catch (err) {
    console.warn("Failed to fetch leave approval groups from database:", err);
  }
  return getLeaveApprovalGroups();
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

    const { error } = await supabase.from("leave_approval_groups").upsert(payload, {
      onConflict: "id",
    });
    return !error;
  } catch (err) {
    console.error("Exception saving leave_approval_groups:", err);
    return false;
  }
}

export async function deleteLeaveApprovalGroupFromDb(groupId: string): Promise<boolean> {
  try {
    const { error } = await supabase.from("leave_approval_groups").delete().eq("id", groupId);
    return !error;
  } catch (err) {
    console.error("Exception deleting leave_approval_groups:", err);
    return false;
  }
}
