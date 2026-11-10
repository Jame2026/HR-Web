import { api } from "@/shared/lib/apiClient";
import type { LeaveFormData, LeaveRequest } from "../types";

export interface CreateLeaveInput {
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: "pending" | "approved";
  period?: "daily" | "hourly" | "half";
  start_minute?: number;
  end_minute?: number;
}

const minutes = (value: string | undefined) => {
  if (!value || !/^\d{2}:\d{2}$/.test(value)) throw new Error("Select the leave start and end times.");
  const [hour, minute] = value.split(":").map(Number);
  if (hour > 23 || minute > 59) throw new Error("Select valid leave times.");
  return hour * 60 + minute;
};

export const annualLeaveInput = (employeeId: string, form: LeaveFormData) => {
  const period = form.annual_period || "daily";
  return {
    employee_id: employeeId, start_date: form.start_date, end_date: form.end_date, period,
    ...(period === "hourly" ? { start_minute: minutes(form.annual_start_time), end_minute: minutes(form.annual_end_time) } : {}),
  };
};

export const calculateAnnualLeave = (employeeId: string, form: LeaveFormData) =>
  api.post<{ days: number; workingMinutes: number }>("/leaves/calculate", annualLeaveInput(employeeId, form));

export const createLeaveRequest = (input: CreateLeaveInput) => api.post<LeaveRequest>("/leaves", input);

export const cancelLeaveRequest = (id: string, reason: string) =>
  api.post<{ id: string; status: string; reason: string | null }>(`/leaves/${id}/cancel`, { reason });

export const deleteLeaveRequest = (id: string) => api.delete<{ id: string }>(`/leaves/${id}`);

export const bulkDeleteLeaveRequests = (ids: string[]) => api.post<{ count: number }>("/leaves/bulk-delete", { ids });

export const bulkApproveLeaveRequests = (ids: string[]) => api.post<{ count: number }>("/leaves/bulk-approve", { ids });
