import { api } from "@/shared/lib/apiClient";
import type { LeaveRequest } from "../types";

export interface CreateLeaveInput {
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: "pending" | "approved";
}

export const createLeaveRequest = (input: CreateLeaveInput) => api.post<LeaveRequest>("/leaves", input);

export const cancelLeaveRequest = (id: string, reason: string) =>
  api.post<{ id: string; status: string; reason: string | null }>(`/leaves/${id}/cancel`, { reason });

export const deleteLeaveRequest = (id: string) => api.delete<{ id: string }>(`/leaves/${id}`);

export const bulkDeleteLeaveRequests = (ids: string[]) => api.post<{ count: number }>("/leaves/bulk-delete", { ids });

export const bulkApproveLeaveRequests = (ids: string[]) => api.post<{ count: number }>("/leaves/bulk-approve", { ids });
