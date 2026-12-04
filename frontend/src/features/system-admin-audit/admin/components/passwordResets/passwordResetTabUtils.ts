import type { PasswordResetRequest } from "../../types";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";

export type ResetStatusFilter = "all" | "pending" | "approved" | "rejected";
export type ResetTypeFilter = "all" | "email" | "phone";
export type ResetDateFilter = "all" | "today" | "7d" | "30d";

export interface ResetFilters {
  status: ResetStatusFilter;
  query: string;
  type: ResetTypeFilter;
  date: ResetDateFilter;
}

export const RESET_PAGE_SIZE = 10;

export interface ResetContact {
  display: string;
  isPhone: boolean;
}

export function getResetContact(request: PasswordResetRequest): ResetContact {
  const isPhone = isPhoneSyntheticEmail(request.email);
  return {
    display: isPhone ? formatDisplayPhone(syntheticEmailToPhone(request.email)) : request.email,
    isPhone,
  };
}

function startOfDateRange(date: ResetDateFilter): Date | null {
  if (date === "all") return null;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (date === "7d") start.setDate(start.getDate() - 6);
  if (date === "30d") start.setDate(start.getDate() - 29);
  return start;
}

export function applyResetFilters(requests: PasswordResetRequest[], filters: ResetFilters): PasswordResetRequest[] {
  const query = filters.query.trim().toLowerCase();
  const rangeStart = startOfDateRange(filters.date);
  return requests.filter((request) => {
    if (filters.status !== "all" && request.status !== filters.status) return false;
    const contact = getResetContact(request);
    if (filters.type === "phone" && !contact.isPhone) return false;
    if (filters.type === "email" && contact.isPhone) return false;
    if (query && !contact.display.toLowerCase().includes(query) && !request.email.toLowerCase().includes(query)) return false;
    if (rangeStart && new Date(request.requested_at) < rangeStart) return false;
    return true;
  });
}

export function countByStatus(requests: PasswordResetRequest[]): Record<ResetStatusFilter, number> {
  return {
    all: requests.length,
    pending: requests.filter((r) => r.status === "pending").length,
    approved: requests.filter((r) => r.status === "approved").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
  };
}
