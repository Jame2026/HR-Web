import { api } from "@/shared/lib/apiClient";
import type {
  ApprovalModule, ApprovalPreviewData, ApprovalStatus, ApprovalAssignment, ApprovalFlow, NumberedApprovalStep, ApprovalReview, AssignmentScope, ApprovalSettings,
} from "./types";

/**
 * Approval Flows API calls. Types, labels and helpers live in their own files and are re-exported
 * here so existing imports from "./api" keep working.
 */
export * from "./types";
export * from "./labels";
export * from "./approvalRequestPath";
export * from "./reviewerTitles";
export * from "./approvalDisplaySteps";

type NamedReference = { name: string };

export interface ApprovalEmployee {
  id: string;
  name: string;
  code: string | null;
  avatarUrl?: string | null;
  position?: string | null;
  role?: string | null;
  department?: string | null;
  employeeLevel?: string | null;
}

/** Loads the choices for each assignment scope filter from the reference endpoints. */
async function loadScopeOptions(): Promise<Record<AssignmentScope, string[]>> {
  const [branches, sites, departments, positions, employeeTypes] = await Promise.all([
    api.get<(NamedReference & { company_name: string | null })[]>("/reference/branches"),
    api.get<NamedReference[]>("/reference/work-locations"),
    api.get<NamedReference[]>("/reference/departments"),
    api.get<NamedReference[]>("/reference/positions"),
    api.get<NamedReference[]>("/reference/employee-types"),
  ]);

  return {
    business_units: branches.map(branch => branch.company_name?.trim() || branch.name),
    sites: sites.map(site => site.name),
    departments: departments.map(department => department.name),
    positions: positions.map(position => position.name),
    employee_types: employeeTypes.map(type => type.name),
  };
}

const APPROVAL_FLOWS_API_PATH = "/approval-flows";
export const approvalApi = {
  getPreview: (module: ApprovalModule, employeeId: string, leaveDays?: number, signal?: AbortSignal) =>
    api.get<ApprovalPreviewData | null>(`${APPROVAL_FLOWS_API_PATH}/preview?${new URLSearchParams({
      module, employeeId, ...(leaveDays !== undefined && { leaveDays: String(leaveDays) }),
    })}`, { signal }),
  getSettings: () => api.get<ApprovalSettings>(`${APPROVAL_FLOWS_API_PATH}/settings`),
  createModule: (code: string, name: string) => api.post(`${APPROVAL_FLOWS_API_PATH}/modules`, { code, name }),
  createModules: (modules: { code: ApprovalModule; name: string }[]) => api.post(`${APPROVAL_FLOWS_API_PATH}/modules/bulk`, modules),
  updateModule: (code: string, name: string) => api.put(`${APPROVAL_FLOWS_API_PATH}/modules/${encodeURIComponent(code)}`, { name }),
  deleteModule: (code: string) => api.delete(`${APPROVAL_FLOWS_API_PATH}/modules/${encodeURIComponent(code)}`),
  loadScopeOptions: loadScopeOptions,
  searchEmployees: (search: string) => api.get<ApprovalEmployee[]>(`${APPROVAL_FLOWS_API_PATH}/employees?search=${encodeURIComponent(search)}`),
  saveFlow: ({ id, name, steps, is_active }: ApprovalFlow) => {
    const data = { name, steps, is_active };
    return id ? api.put(`${APPROVAL_FLOWS_API_PATH}/flows/${encodeURIComponent(id)}`, data) : api.post(`${APPROVAL_FLOWS_API_PATH}/flows`, data);
  },
  saveSteps: (flow: ApprovalFlow, steps: NumberedApprovalStep[]) =>
    api.put(`${APPROVAL_FLOWS_API_PATH}/flows/${encodeURIComponent(flow.id ?? "")}/steps`, { steps, expectedSteps: flow.steps }),
  deleteFlow: (id: string) => api.delete(`${APPROVAL_FLOWS_API_PATH}/flows/${encodeURIComponent(id)}`),
  saveAssignment: (assignment: ApprovalAssignment, modules: ApprovalModule[] = [assignment.module]) => {
    const {
      id, flow_id, module, priority, is_active,
      business_units, sites, departments, positions, employee_types,
    } = assignment;
    const fields = {
      flow_id, priority, is_active,
      business_units, sites, departments, positions, employee_types,
    };
    if (!id && modules.length > 1) return api.post(`${APPROVAL_FLOWS_API_PATH}/assignments/bulk`, { modules, fields });
    const data = { ...fields, module: modules[0] ?? module };
    return id ? api.put(`${APPROVAL_FLOWS_API_PATH}/assignments/${encodeURIComponent(id)}`, data) : api.post(`${APPROVAL_FLOWS_API_PATH}/assignments`, data);
  },
  deleteAssignment: (id: string) => api.delete(`${APPROVAL_FLOWS_API_PATH}/assignments/${encodeURIComponent(id)}`),
  getReview: (id: string) => api.get<ApprovalReview>(`${APPROVAL_FLOWS_API_PATH}/reviews/${encodeURIComponent(id)}`),
  submitDecision: (id: string, action: "approve" | "reject" | "cancel", remark: string, version: number) =>
    api.post<{ status: ApprovalStatus }>(`${APPROVAL_FLOWS_API_PATH}/reviews/${encodeURIComponent(id)}/decisions`, { action, remark, version }),
};
