/**
 * Leave attached to an attendance day, as the API returns it.
 *
 * `portion` says whether the whole day, or only the morning/afternoon, is leave.
 * The attendance row keeps its punches; this is what tells the UI to highlight the
 * day instead of counting it as absent. The pure rules live in `attendanceLeaveIndex`
 * so the node test runner can import them without React or the API client.
 */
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

/** Leave covering today, plus the type colours, for the banner. */
export async function fetchLeaveCalendar(from: string, to: string): Promise<LeaveCalendarResponse> {
  const query = new URLSearchParams({ from, to });
  const data = await api.get<LeaveCalendarResponse>(`/attendance/leave-calendar?${query.toString()}`);
  return {
    today: data?.today ?? from,
    days: Array.isArray(data?.days) ? data.days : [],
    types: Array.isArray(data?.types) ? data.types : [],
  };
}
