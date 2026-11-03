import { api } from "@/shared/lib/apiClient";
import {
  type LeaveApprovalFlowStep,
} from "./leaveApprovalGroupTypes";

const tableStepCache = new Map<string, LeaveApprovalFlowStep[]>();
const cacheKey = (unitId?: string, unitName?: string) => unitId || unitName?.trim().toLowerCase() || "default";

export function getStoredTableSteps(unitId?: string, unitName?: string): LeaveApprovalFlowStep[] {
  return tableStepCache.get(cacheKey(unitId, unitName)) || [];
}

export function saveStoredTableSteps(steps: LeaveApprovalFlowStep[], unitId?: string, unitName?: string): boolean {
  tableStepCache.set(cacheKey(unitId, unitName), steps);
  window.dispatchEvent(new CustomEvent("leave_approval_table_steps_updated", { detail: { steps, unitId, unitName } }));
  window.dispatchEvent(new CustomEvent("leave_approver_flow_updated", { detail: { branchId: unitId, branchName: unitName } }));
  return true;
}

export async function fetchLeaveApprovalFlowFromDb(
  unitId?: string,
  unitName?: string
): Promise<LeaveApprovalFlowStep[] | null> {
  try {
    if (!unitId && !unitName) return null;

    const rows = await api.get<any[]>(`/reference/leave-approval-flows?unitId=${encodeURIComponent(unitId)}`);
    const data = rows.find((row) => (unitId ? row.unit_id === unitId : row.unit_name === unitName));
    if (data && Array.isArray(data.steps)) {
      const steps = data.steps as LeaveApprovalFlowStep[];
      saveStoredTableSteps(steps, unitId, unitName);
      return steps;
    }
    return [];
  } catch (err) {
    console.warn("Failed to fetch leave approval flow from database:", err);
  }
  return null;
}

export async function saveLeaveApprovalFlowToDb(
  steps: LeaveApprovalFlowStep[],
  unitId: string,
  unitName: string,
  isSite: boolean = false
): Promise<boolean> {
  try {
    const flowId = `flow-${unitId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    const payload = {
      id: flowId,
      unit_id: unitId,
      unit_name: unitName,
      is_site: Boolean(isSite),
      flow_name: `${unitName} Approval Flow`,
      steps: steps,
      updated_at: new Date().toISOString(),
    };

    await api.put("/reference/leave-approval-flows", payload);
    saveStoredTableSteps(steps, unitId, unitName);
    return true;
  } catch (err) {
    console.error("Exception saving leave_approval_flows to database:", err);
    return false;
  }
}
