// Pure rules live in attendanceLeaveIndex.ts; this file adds the network call.
import { api } from "@/shared/lib/apiClient";
import type { LeaveDayEntry } from "./attendanceLeaveIndex";

export type {
  AttendanceLeave, LeaveDayEntry, LeaveHighlightStatus, LeavePortion,
} from "./attendanceLeaveIndex";
export {
  buildLeaveIndex, coversHalf, clockedInDuringLeave, leaveKey, leaveOverridesDay, onLeaveLabel,
} from "./attendanceLeaveIndex";

export interface LeaveCalendarResponse {
  today: string;
  days: LeaveDayEntry[];
  types: Array<{ id: string; code: string; name: string; color: string; isUnpaid?: boolean }>;
}

export async function fetchLeaveCalendar(from: string, to: string): Promise<LeaveCalendarResponse> {
  const query = new URLSearchParams({ from, to });
  const data = await api.get<LeaveCalendarResponse>(`/attendance/leave-calendar?${query.toString()}`);
  return {
    today: data?.today ?? from,
    days: Array.isArray(data?.days) ? data.days : [],
    types: Array.isArray(data?.types) ? data.types : [],
  };
}
