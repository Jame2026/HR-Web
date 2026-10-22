import { supabase } from "@/lib/supabase";
import {
  type LeaveApprovalFlowStep,
  STEPS_STORAGE_PREFIX,
  DEFAULT_UNI_TABLE_STEPS,
  convertApproverConfigsToTableSteps,
  convertTableStepsToApproverConfigs,
} from "./leaveApprovalGroupTypes";

export function getStoredTableSteps(unitId?: string, unitName?: string): LeaveApprovalFlowStep[] {
  try {
    if (unitId) {
      const raw = localStorage.getItem(`${STEPS_STORAGE_PREFIX}_${unitId}`);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    }
    if (unitName) {
      const raw = localStorage.getItem(`${STEPS_STORAGE_PREFIX}_${unitName.trim().toLowerCase()}`);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    }

    const LEGACY_KEY = "hrsystem_leave_approver_flows";
    if (unitId) {
      const legacyRaw = localStorage.getItem(`${LEGACY_KEY}_${unitId}`);
      if (legacyRaw !== null) {
        const converted = convertApproverConfigsToTableSteps(JSON.parse(legacyRaw));
        if (Array.isArray(converted)) return converted;
      }
    }
    if (unitName) {
      const legacyRaw = localStorage.getItem(`${LEGACY_KEY}_${unitName.trim().toLowerCase()}`);
      if (legacyRaw !== null) {
        const converted = convertApproverConfigsToTableSteps(JSON.parse(legacyRaw));
        if (Array.isArray(converted)) return converted;
      }
    }

    const isUni =
      !unitName ||
      /uni|holding|noble/i.test(unitName) ||
      unitId === "cf4826f4-c8ee-4e58-a27d-1b4481eb91f7";

    if (isUni) {
      const globalRaw = localStorage.getItem(STEPS_STORAGE_PREFIX);
      if (globalRaw !== null) {
        const parsed = JSON.parse(globalRaw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasStale = parsed.some(
            (p: any) => p.flowType === "Employee" || p.description === "Chea Tiengchanvathna"
          );
          if (!hasStale) return parsed;
        }
      }
      return DEFAULT_UNI_TABLE_STEPS;
    }

    return [];
  } catch {
    return [];
  }
}

export function saveStoredTableSteps(steps: LeaveApprovalFlowStep[], unitId?: string, unitName?: string): boolean {
  try {
    const legacyConfigs = convertTableStepsToApproverConfigs(steps);

    if (unitId) {
      localStorage.setItem(`${STEPS_STORAGE_PREFIX}_${unitId}`, JSON.stringify(steps));
      localStorage.setItem(`hrsystem_leave_approver_flows_${unitId}`, JSON.stringify(legacyConfigs));
    }
    if (unitName) {
      localStorage.setItem(`${STEPS_STORAGE_PREFIX}_${unitName.trim().toLowerCase()}`, JSON.stringify(steps));
      localStorage.setItem(`hrsystem_leave_approver_flows_${unitName.trim().toLowerCase()}`, JSON.stringify(legacyConfigs));
    }
    if (!unitId || unitId === "cf4826f4-c8ee-4e58-a27d-1b4481eb91f7") {
      localStorage.setItem(STEPS_STORAGE_PREFIX, JSON.stringify(steps));
    }
    window.dispatchEvent(
      new CustomEvent("leave_approval_table_steps_updated", { detail: { steps, unitId, unitName } })
    );
    window.dispatchEvent(
      new CustomEvent("leave_approver_flow_updated", { detail: { branchId: unitId, branchName: unitName } })
    );
    return true;
  } catch {
    return false;
  }
}

export async function fetchLeaveApprovalFlowFromDb(
  unitId?: string,
  unitName?: string
): Promise<LeaveApprovalFlowStep[] | null> {
  try {
    if (!unitId && !unitName) return null;

    let query = supabase.from("leave_approval_flows").select("*");
    if (unitId) query = query.eq("unit_id", unitId);
    else if (unitName) query = query.eq("unit_name", unitName);

    const { data, error } = await query.maybeSingle();
    if (!error && data && Array.isArray(data.steps)) {
      const steps = data.steps as LeaveApprovalFlowStep[];
      saveStoredTableSteps(steps, unitId, unitName);
      return steps;
    }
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
  saveStoredTableSteps(steps, unitId, unitName);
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

    const { error } = await supabase.from("leave_approval_flows").upsert(payload, {
      onConflict: "unit_id",
    });
    return !error;
  } catch (err) {
    console.error("Exception saving leave_approval_flows to database:", err);
    return false;
  }
}
