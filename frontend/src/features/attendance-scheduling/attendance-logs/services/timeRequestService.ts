import { api } from "@/shared/lib/apiClient";
import type { TimeRequest, CreateTimeRequestPayload } from "../types";

export * from "./timeRequestApprovalService";

export interface FetchTimeRequestsParams {
  branchId?: string | null;
  status?: string;
  startDate?: string;
  endDate?: string;
  searchQuery?: string;
}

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

export async function createTimeRequest(
  payload: CreateTimeRequestPayload,
  _actorName?: string,
  _actorRole?: string
): Promise<TimeRequest> {
  return api.post<TimeRequest>("/attendance/time-requests", payload);
}

export async function fetchTimeRequestSchedule(employeeId: string, date: string) {
  const query = new URLSearchParams({ employeeId, date });
  return api.get<import("../components/time-requests/timeRequestViewUtils").TimeRequestSchedule>(`/attendance/time-requests/schedule?${query}`);
}
