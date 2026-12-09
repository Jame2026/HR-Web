import type { CSSProperties } from "react";
import { safeLeaveColor, withAlpha } from "@/features/leave-holidays/leave/utils/leaveTypeStyle";
import type { AttendanceLeave } from "../services/attendanceLeaveIndex";

/**
 * Row tint for a `<tr>` that falls on a leave day.
 *
 * Approved leave gets the type's colour at 10% with a solid inset accent; pending
 * leave is much lighter with a faded accent, so it reads as provisional. Kept out of
 * `LeaveRowBadge.tsx` because that file must only export components (fast refresh).
 */
export function leaveRowStyle(leave: AttendanceLeave): CSSProperties {
  const color = safeLeaveColor(leave.color);
  if (leave.status === "approved") {
    return { backgroundColor: withAlpha(color, 0.1), boxShadow: `inset 3px 0 0 0 ${color}` };
  }
  return { backgroundColor: withAlpha(color, 0.04), boxShadow: `inset 3px 0 0 0 ${withAlpha(color, 0.45)}` };
}
