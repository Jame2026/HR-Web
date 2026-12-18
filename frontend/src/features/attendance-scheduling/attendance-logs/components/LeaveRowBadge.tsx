import { columnStyle } from "./recordAppearance";
import { badgeStyle, useStatusPreferences } from "./attendanceStatusPreferences";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { readableTextOn, safeLeaveColor, withAlpha } from "@/features/leave-holidays/leave/utils/leaveTypeStyle";
import { onLeaveLabel, type AttendanceLeave } from "../services/attendanceLeaveService";

interface LeaveRowBadgeProps {
  leave: AttendanceLeave;
  hasPunchDuringLeave: boolean;
}

export function LeaveRowBadge({ leave, hasPunchDuringLeave }: Readonly<LeaveRowBadgeProps>) {
  const $ui = useAppUiText();
  const preferences = useStatusPreferences();
  const label = onLeaveLabel(leave);
  const approved = leave.status === "approved";
  const statusTooltip = approved
    ? $ui("Approved {{value0}}", { value0: leave.typeName })
    : $ui("{{value0}} is waiting for approval", { value0: leave.typeName });
  const titleText = leave.reason ? `${label} (${statusTooltip})` : statusTooltip;
  const code = (leave.typeCode || leave.typeName).toUpperCase();
  const detail = [
    leave.portion === "FULL" ? "" : `(${leave.portion})`,
    leave.reason?.trim() || leave.typeName,
  ].filter(Boolean).join(" ");
  const color = safeLeaveColor(leave.color);
  const tagStyle = approved
    ? { backgroundColor: color, color: readableTextOn(color) }
    : { backgroundColor: withAlpha(color, 0.12), borderColor: color, color };

  return (
    <>
      <span
        className="inline-flex max-w-full items-center gap-1 whitespace-nowrap font-normal text-foreground"
        title={titleText}
      >
        <span
          className={`inline-flex h-5 min-w-11 shrink-0 items-center justify-center rounded-bl-[4px] rounded-tr-[4px] px-1.5 text-[11px] leading-none font-normal ${
            approved ? "" : "border border-dashed"
          }`}
          style={badgeStyle(preferences.Leave, !approved) ?? tagStyle}
        >
          {preferences.labels?.Leave ?? code}
        </span>
        <span style={columnStyle(preferences.columns?.Status)} className="max-w-[240px] truncate text-[13px] leading-5 font-normal tabular-nums">: {detail}</span>
      </span>

      {hasPunchDuringLeave && leave.portion === "FULL" && (
        <span
          className="inline-flex items-center text-xs font-medium text-amber-700 dark:text-amber-400"
          title={$ui("This person clocked in on a full day of leave. Review the record.")}
        >
          <span>{$ui("Clocked in during leave")}</span>
        </span>
      )}
    </>
  );
}
