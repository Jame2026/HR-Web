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

/**
 * Soft-delete a request with a reason, without reversing its approved attendance correction.
 * It goes to the Recycle Bin with its status kept; the reason is kept in the audit log.
 */
export async function deleteTimeRequest(requestId: string, reason: string): Promise<void> {
  await api.delete(`/attendance/time-requests/${requestId}`, { body: JSON.stringify({ reason }) });
}

export async function voidTimeRequest(requestId: string, remark: string): Promise<void> {
  await api.post(`/attendance/time-requests/${requestId}/void`, { remark });
}
