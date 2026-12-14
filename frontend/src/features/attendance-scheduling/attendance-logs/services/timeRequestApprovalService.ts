import { api } from "@/shared/lib/apiClient";
import type { TimeRequest } from "../types";

export interface ApproveTimeRequestParams {
  request: TimeRequest;
  approverEmployeeId: string;
  approverName: string;
  actorRole: string;
  workStartTime?: string;
  graceMinutes?: number;
}

/**
 * Request approval and attendance synchronization using the authenticated session.
 */
export async function approveTimeRequest(params: ApproveTimeRequestParams): Promise<void> {
  await api.post(`/attendance/time-requests/${params.request.id}/approve`, {});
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
