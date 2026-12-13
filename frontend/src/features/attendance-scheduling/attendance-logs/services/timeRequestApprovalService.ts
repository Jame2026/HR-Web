import { api } from "@/shared/lib/apiClient";
import type { TimeRequest } from "../types";

export interface ApproveTimeRequestParams {
  request: TimeRequest;
  approverEmployeeId: string;
  approverName: string;
  actorRole: string;
  workStartTime?: string;
  graceMinutes?: number;
  remark: string;
}

/**
 * Request approval and attendance synchronization using the authenticated session.
 */
export async function approveTimeRequest(params: ApproveTimeRequestParams): Promise<TimeRequest> {
  return api.post<TimeRequest>(`/attendance/time-requests/${params.request.id}/approve`, { remark: params.remark });
}

export interface RejectTimeRequestParams {
  requestId: string;
  approverEmployeeId: string;
  rejectionReason: string;
  approverName: string;
  actorRole: string;
}

/**
 * Submit the required rejection reason; the API checks access and pending status.
 */
export async function rejectTimeRequest(params: RejectTimeRequestParams): Promise<void> {
  await api.post(`/attendance/time-requests/${params.requestId}/reject`, {
    reason: params.rejectionReason,
  });
}

export interface DeleteTimeRequestParams {
  requestId: string;
  actorName: string;
  actorRole: string;
}

/**
 * Soft-delete a request without reversing its approved attendance correction.
 */
export async function deleteTimeRequest(params: DeleteTimeRequestParams): Promise<void> {
  await api.delete(`/attendance/time-requests/${params.requestId}`);
}

export async function voidTimeRequest(requestId: string, remark: string): Promise<void> {
  await api.post(`/attendance/time-requests/${requestId}/void`, { remark });
}

export interface TimeRequestFlowStep {
  id: string;
  approvalCondition: "AND" | "OR" | "CC";
  conditionPrefix?: "AND" | "OR" | "CC" | "";
  flowTitle: string;
  flowType: "Line Supervisor" | "Head of Department" | "HR Division and Department" | "Employee" | "Role";
  description: string;
  employeeId?: string;
  condition: string;
  step: number;
  expiredHours?: string | number;
  displayInPrint: boolean;
}

export interface TimeRequestApprovalGroup {
  id: string;
  flowName: string;
  sortOrder: number;
  businessUnit: string[];
  site: string[];
  department: string[];
  position: string[];
  employeeType: string[];
  steps: TimeRequestFlowStep[];
}

const approvalGroupsEndpoint = "/attendance/time-requests/approval-groups";

interface ApprovalGroupResponse {
  id: string;
  name: string;
  sort_order: number;
  business_units: string[];
  sites: string[];
  departments: string[];
  positions: string[];
  employee_types: string[];
  steps: TimeRequestFlowStep[] | null;
}

function approvalGroupFromResponse(row: ApprovalGroupResponse): TimeRequestApprovalGroup {
  return {
    id: row.id,
    flowName: row.name,
    sortOrder: row.sort_order,
    businessUnit: row.business_units,
    site: row.sites,
    department: row.departments,
    position: row.positions,
    employeeType: row.employee_types,
    steps: row.steps ?? [],
  };
}

export const timeRequestApprovalStorage = {
  async load() {
    const rows = await api.get<ApprovalGroupResponse[]>(approvalGroupsEndpoint);
    return rows.map(approvalGroupFromResponse);
  },

  async save(group: TimeRequestApprovalGroup) {
    const row = await api.post<ApprovalGroupResponse>(approvalGroupsEndpoint, {
      id: group.id || undefined,
      name: group.flowName,
      sort_order: group.sortOrder,
      business_units: group.businessUnit ?? [],
      sites: group.site,
      departments: group.department,
      positions: group.position ?? [],
      employee_types: group.employeeType,
      steps: group.steps ?? [],
    });
    return approvalGroupFromResponse(row);
  },

  async remove(id: string): Promise<void> {
    await api.delete(`${approvalGroupsEndpoint}/${id}`);
  },
};
