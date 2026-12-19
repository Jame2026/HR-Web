import { useSearchParams } from "react-router-dom";
import type { ApprovalAssignment, ApprovalFlow, ApprovalSettings } from "./types";

export type SettingsTab = "flows" | "assignments" | "modules" | "reviewers";
export type FlowCondition = "AND" | "OR";

const newAssignment: ApprovalAssignment = {
  flow_id: "", module: "time_request", priority: 1, is_active: true,
  business_units: [], sites: [], departments: [], positions: [], employee_types: [],
};
const newFlow: ApprovalFlow = { name: "", steps: [], is_active: true };

/**
 * Approval Flows settings state kept in the URL: the open tab (`tab`), the flow editor
 * (`form`, `flowId`, `condition`), and the assignment / module editors (`assignment`, `module`).
 */
export function useApprovalSettingsUrl(settings?: ApprovalSettings) {
  const [params, setParams] = useSearchParams();
  const form = params.get("form");
  const flowId = params.get("flowId");
  const createCondition: FlowCondition = params.get("condition") === "OR" ? "OR" : "AND";
  const tabParam = params.get("tab");
  const requestedTab = tabParam === "assignments" || tabParam === "modules" || tabParam === "reviewers" ? tabParam : "flows";
  const tab: SettingsTab = form === "create" || form === "edit" ? "flows" : requestedTab;
  const assignmentParam = tab === "assignments" ? params.get("assignment") : null;
  const assignment = assignmentParam === "new" ? newAssignment
    : settings?.assignments.find(item => item.id === assignmentParam);
  const moduleParam = tab === "modules" ? params.get("module") : null;
  const editingFlow = form === "edit" && flowId ? settings?.flows.find(item => item.id === flowId) : undefined;
  const flow = form === "create" ? newFlow : editingFlow;

  /** Opens the flow editor ("create" with a condition, or "edit" with an id), or closes it with null. */
  function setFlowForm(
    mode: "create" | "edit" | null,
    { id, replace = false, condition }: { id?: string; replace?: boolean; condition?: FlowCondition } = {},
  ) {
    setParams(current => {
      const next = new URLSearchParams(current);
      next.delete("tab");
      next.delete("assignment");
      next.delete("module");
      if (mode) next.set("form", mode);
      else next.delete("form");
      if (mode === "edit" && id) next.set("flowId", id);
      else next.delete("flowId");
      if (mode === "create" && condition) next.set("condition", condition);
      else next.delete("condition");
      return next;
    }, { replace });
  }

  /** Switches tab and closes every open editor. */
  function selectTab(nextTab: SettingsTab) {
    setParams(current => {
      const next = new URLSearchParams(current);
      for (const key of ["form", "flowId", "condition", "assignment", "module"]) next.delete(key);
      if (nextTab === "flows") next.delete("tab");
      else next.set("tab", nextTab);
      return next;
    });
  }

  /** Opens (or closes, with null) an editor on the current tab: "new" or a record id/code. */
  function setEditorParam(key: "assignment" | "module", value: string | null) {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  }

  /** Closes the assignment and module editors after a save, without adding a history entry. */
  function closeEditors() {
    setParams(current => {
      const next = new URLSearchParams(current);
      next.delete("assignment");
      next.delete("module");
      return next;
    }, { replace: true });
  }

  return { tab, form, flow, createCondition, assignment, moduleParam, setFlowForm, selectTab, setEditorParam, closeEditors };
}
