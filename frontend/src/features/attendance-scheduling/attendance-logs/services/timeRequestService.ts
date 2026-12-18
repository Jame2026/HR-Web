import { api } from "@/shared/lib/apiClient";
import type { AttendanceRecord, TimeRequest, CreateTimeRequestPayload } from "../types";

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

/** Always use the saved punches for this employee and day, including approved corrections. */
export async function fetchTimeRequestDay(employeeId: string, date: string) {
  const query = new URLSearchParams({ employeeId, date });
  const [schedule, record] = await Promise.all([
    fetchTimeRequestSchedule(employeeId, date),
    api.get<AttendanceRecord | null>(`/attendance/time-log?${query}`),
  ]);
  return { date, schedule, record };
}

export async function saveTimeRequestAttachment(id: string, attachmentUrl: string, attachmentName: string | null, previousUrl?: string | null): Promise<TimeRequest> {
  return api.post<TimeRequest>(`/attendance/time-requests/${id}/attachment`, { attachment_url: attachmentUrl, attachment_name: attachmentName, previous_url: previousUrl });
}
