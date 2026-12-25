import { api } from "@/shared/lib/apiClient";
import { getLeaveTypeSlug } from "./leaveSettingsService";
import type { LeaveExportApprovalTrail, LeaveFormData, LeaveRequest } from "../types";

export interface CreateLeaveInput {
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: "pending" | "approved" | "recorded";
  period?: "daily" | "hourly" | "half";
  start_minute?: number;
  end_minute?: number;
}

/** "08:30 AM" -> 510 minutes past midnight. */
const clockMinutes = (value: string | undefined) => {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec((value || "").trim());
  if (!match) return undefined;
  const hour = Number(match[1]) % 12 + (match[3]?.toUpperCase() === "PM" ? 12 : 0);
  const minute = Number(match[2]);
  if (minute > 59) return undefined;
  return hour * 60 + minute;
};

export const annualLeaveInput = (employeeId: string, form: LeaveFormData) => {
  const period = getLeaveTypeSlug(form.leave_type) === "annual" ? form.annual_period || "daily" : "daily";
  const startMinute = clockMinutes(form.annual_start_time);
  const endMinute = clockMinutes(form.annual_end_time);
  return {
    employee_id: employeeId, start_date: form.start_date, end_date: form.end_date, period,
    ...(period !== "daily" && startMinute !== undefined && endMinute !== undefined
      ? { start_minute: startMinute, end_minute: endMinute } : {}),
  };
};

async function postWithTimeout<T>(url: string, body: unknown, timeoutMs = 30_000): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await api.post<T>(url, body, { signal: controller.signal });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw new Error("Request timed out while saving leave request. Please try again.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export const calculateAnnualLeave = (employeeId: string, form: LeaveFormData) =>
  postWithTimeout<{ days: number; workingMinutes: number }>("/leaves/calculate", annualLeaveInput(employeeId, form));

export const createLeaveRequest = (input: CreateLeaveInput) => postWithTimeout<LeaveRequest>("/leaves", input);

export const cancelLeaveRequest = (id: string, reason: string) =>
  api.post<{ id: string; status: string; reason: string | null }>(`/leaves/${id}/cancel`, { reason });

export const deleteLeaveRequest = (id: string, reason: string) =>
  api.delete<{ id: string }>(`/leaves/${id}`, { body: JSON.stringify({ reason }) });

export const bulkDeleteLeaveRequests = (ids: string[], reason: string) =>
  api.post<{ count: number }>("/leaves/bulk-delete", { ids, reason });

export const bulkApproveLeaveRequests = (ids: string[]) => api.post<{ count: number }>("/leaves/bulk-approve", { ids });

export interface LeaveDecisionTrailParticipant {
  id: string;
  name: string;
  role: string;
  avatarUrl: string | null;
}

export interface LeaveDecisionTrailStep {
  id: string;
  step: number;
  flowType: string;
  condition: "AND" | "OR";
  participants: LeaveDecisionTrailParticipant[];
  decisions: Array<{
    employeeId: string;
    action: "endorse" | "approve" | "reject";
    note: string;
    createdAt: string;
  }>;
}

/** The approval chain the server actually applied. Never inferred from local flow settings. */
export interface LeaveDecisionTrail {
  available: boolean;
  legacy?: boolean;
  reason?: string;
  steps: LeaveDecisionTrailStep[];
}

const TRAIL_CACHE_LIMIT = 100;
const decisionTrailCache = new Map<string, LeaveDecisionTrail>();

function trailCacheKey(id: string, status?: string): string {
  return `${id}:${(status || "").toLowerCase()}`;
}

export function getCachedLeaveDecisionTrail(id: string, status?: string): LeaveDecisionTrail | undefined {
  return decisionTrailCache.get(trailCacheKey(id, status));
}

export function invalidateLeaveDecisionTrail(id?: string): void {
  if (!id) {
    decisionTrailCache.clear();
    return;
  }
  const prefix = `${id}:`;
  for (const key of decisionTrailCache.keys()) {
    if (key.startsWith(prefix)) decisionTrailCache.delete(key);
  }
}

export async function fetchLeaveDecisionTrail(id: string, status?: string): Promise<LeaveDecisionTrail> {
  const data = await api.get<LeaveDecisionTrail>(`/leaves/${encodeURIComponent(id)}/decision-trail`);
  const key = trailCacheKey(id, status);
  if (decisionTrailCache.size >= TRAIL_CACHE_LIMIT) {
    const oldest = decisionTrailCache.keys().next().value;
    if (oldest) decisionTrailCache.delete(oldest);
  }
  decisionTrailCache.set(key, data);
  return data;
}

const EXPORT_TRAILS_CHUNK_SIZE = 500;

export async function fetchLeaveExportApprovals(
  ids: string[]
): Promise<Record<string, LeaveExportApprovalTrail>> {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  if (uniqueIds.length === 0) return {};

  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += EXPORT_TRAILS_CHUNK_SIZE) {
    chunks.push(uniqueIds.slice(i, i + EXPORT_TRAILS_CHUNK_SIZE));
  }

  const results = await Promise.all(
    chunks.map((chunk) =>
      postWithTimeout<Record<string, LeaveExportApprovalTrail>>("/leaves/export-trails", { ids: chunk })
    )
  );
  return Object.assign({}, ...results);
}
