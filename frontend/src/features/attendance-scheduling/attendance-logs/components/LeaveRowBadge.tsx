import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { safeLeaveColor, readableTextOn, withAlpha } from "@/features/leave-holidays/leave/utils/leaveTypeStyle";
import type { AttendanceLeave } from "../services/attendanceLeaveService";

interface LeaveRowBadgeProps {
  leave: AttendanceLeave;
  hasPunchDuringLeave: boolean;
  size?: "sm" | "md";
}

/**
 * Approved leave is solid in the type's own colour; pending leave is a dashed
 * outline so it reads as provisional and still counts as attendance until approved.
 * A punch during full-day leave is called out separately for HR review.
 */
export function LeaveRowBadge({ leave, hasPunchDuringLeave, size = "sm" }: LeaveRowBadgeProps) {
  const $ui = useAppUiText();
  const color = safeLeaveColor(leave.color);
  const portion = leave.portion === "FULL" ? "" : ` (${leave.portion})`;
  const label = leave.status === "approved"
    ? $ui("On leave – {{value0}}", { value0: `${leave.typeName}${portion}` })
    : $ui("Leave pending – {{value0}}", { value0: `${leave.typeName}${portion}` });

  const approved = leave.status === "approved";
  const padding = size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs font-medium";

  return (
    <>
      <span
        className={`inline-flex items-center gap-1.5 rounded-sm border ${padding}`}
        style={
          approved
            ? { backgroundColor: color, color: readableTextOn(color), borderColor: color }
            : {
              backgroundColor: withAlpha(color, 0.08),
              color,
              borderColor: color,
              borderStyle: "dashed",
            }
        }
        title={leave.status === "approved"
          ? $ui("Approved {{value0}}", { value0: leave.typeName })
          : $ui("{{value0}} is waiting for approval", { value0: leave.typeName })}
      >
        <i className={approved ? "ri-calendar-check-line" : "ri-time-line"} aria-hidden="true" />
        <span>{label}</span>
      </span>

      {hasPunchDuringLeave && leave.portion === "FULL" && (
        <span
          className="inline-flex items-center gap-1.5 rounded-sm border border-warning bg-warning/10 px-2 py-0.5 text-xs font-semibold text-warning"
          title={$ui("This person clocked in on a full day of leave. Review the record.")}
        >
          <i className="ri-error-warning-line" aria-hidden="true" />
          <span>{$ui("Clocked in during leave")}</span>
        </span>
      )}
    </>
  );
}
