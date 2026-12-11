// Pure rules live in attendanceLeaveIndex.ts; this file adds the network call.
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

