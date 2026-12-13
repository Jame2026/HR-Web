import { api } from "@/shared/lib/apiClient";
import type { TimeRequest, CreateTimeRequestPayload, Employee } from "../types";

export * from "./timeRequestApprovalService";

export interface FetchTimeRequestsParams {
  branchId?: string | null;
  status?: string;
  startDate?: string;
  endDate?: string;
  searchQuery?: string;
}

/**
 * Fetch accessible requests with optional branch, status, and date filters.
 */
export async function fetchTimeRequests(
  params: FetchTimeRequestsParams = {}
): Promise<TimeRequest[]> {
  const query = new URLSearchParams();
  if (params.branchId && params.branchId !== "all") query.set("branchId", params.branchId);
  if (params.status && params.status !== "all") query.set("status", params.status);
  if (params.startDate) query.set("startDate", params.startDate);
  if (params.endDate) query.set("endDate", params.endDate);
  const qs = query.toString();
  return api.get<TimeRequest[]>(`/attendance/time-requests${qs ? `?${qs}` : ""}`);
}

/**
 * Submit one correction date; the server verifies whether direct approval is permitted.
 */
export async function createTimeRequest(
  payload: CreateTimeRequestPayload,
  _actorName?: string,
  _actorRole?: string
): Promise<TimeRequest> {
  return api.post<TimeRequest>("/attendance/time-requests", payload);
}

/**
 * Fetch the employee's resolved schedule for an attendance date.
 */
export async function fetchTimeRequestSchedule(employeeId: string, date: string) {
  const query = new URLSearchParams({ employeeId, date });
  return api.get<import("../components/time-requests/timeRequestViewUtils").TimeRequestSchedule>(`/attendance/time-requests/schedule?${query}`);
}

export async function saveTimeRequestAttachment(id: string, attachmentUrl: string, attachmentName: string): Promise<TimeRequest> {
  return api.post<TimeRequest>(`/attendance/time-requests/${id}/attachment`, { attachment_url: attachmentUrl, attachment_name: attachmentName });
}


export interface TimeRequestApprovalPreview {
  mode: "supervisor" | "and" | "or";
  steps?: import("../types").TimeRequestApprovalStep[];
  reviewers: Pick<Employee, "id" | "first_name" | "last_name" | "display_name">[];
}

export function fetchTimeRequestApprovalPreview(employeeId: string) {
  const query = new URLSearchParams({ employeeId });
  return api.get<TimeRequestApprovalPreview | null>(`/attendance/time-requests/approval-preview?${query}`);
}
