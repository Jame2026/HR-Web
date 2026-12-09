import type { CSSProperties } from "react";
import type { AttendanceLeave } from "../services/attendanceLeaveIndex";

/** Accent colours, kept as hex so the inset accent matches sky-500 / sky-300 exactly. */
const APPROVED_ACCENT = "#0ea5e9"; // sky-500
const PENDING_ACCENT = "#7dd3fc"; // sky-300

/**
 * Light-blue highlight for a row cleared by leave: approved gets the full tint,
 * pending a lighter one so it still reads as provisional. These are classes rather
 * than inline styles so the hover state can darken the row. Kept out of
 * `LeaveRowBadge.tsx` because that file must only export components (fast refresh).
 */
export function leaveRowClassName(leave: AttendanceLeave): string {
  return leave.status === "approved"
    ? "bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/40 dark:hover:bg-sky-900/40"
    : "bg-sky-50/60 hover:bg-sky-100/70 dark:bg-sky-950/25 dark:hover:bg-sky-900/30";
}

/**
 * Left accent as an inset shadow: a border-left on a <tr> is unreliable once the
 * table's borders collapse, so this paints the same 4px sky bar instead.
 */
export function leaveRowAccent(leave: AttendanceLeave): CSSProperties {
  const accent = leave.status === "approved" ? APPROVED_ACCENT : PENDING_ACCENT;
  return { boxShadow: `inset 4px 0 0 0 ${accent}` };
}
