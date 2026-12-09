import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import type { AttendanceRecord } from "../types";
import { formatDMY } from "../exports";
import type { Holiday } from "@/features/leave-holidays";
import type { ManagedShift } from "./shifts-manager/types";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
import { resolveRecordSchedule } from "../utils/scheduleDisplayUtils";
import { parseTimeToMinutes } from "../constants";
import { AttendanceRowPunchCell } from "./AttendanceRowPunchCell";
import { AttendanceRowActions } from "./AttendanceRowActions";
import { AttendanceRowEmployeeCell } from "./AttendanceRowEmployeeCell";
import { LeaveRowBadge } from "./LeaveRowBadge";
import { leaveRowStyle } from "../utils/leaveRowStyle";
import { clockedInDuringLeave as isClockedInDuringLeave } from "../services/attendanceLeaveIndex";
import { attendanceRowBadges } from "../utils/attendanceRowBadges";

interface AttendanceTableRowProps {
  record: AttendanceRecord;
  index: number;
  isSelected?: boolean;
  onToggleSelect?: (id: number | string) => void;
  canManage: boolean;
  isFourPunchMode: boolean;
  holidayMap?: Map<string, Holiday>;
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
  todayYMD: string;
  onSelectRecord: (record: AttendanceRecord) => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
  onLogTimeForEmployee?: (employeeId: string) => void;
  onRebuildBiometric?: (employeeId: string, month: string) => void;
}

export const AttendanceTableRow = memo(function AttendanceTableRow({
  record: r,
  index,
  isSelected,
  onToggleSelect,
  canManage,
  isFourPunchMode,
  holidayMap,
  shifts = [],
  scheduleTemplates = [],
  todayYMD,
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onLogTimeForEmployee,
  onRebuildBiometric,
}: AttendanceTableRowProps) {
  const $ui = useAppUiText();
  const emp = r.employees;
  const { dmy, day } = formatDMY(r.date);
  const { shiftTitle, windows, totalShiftHours, lateGraceMinutes, lateCountMode } = resolveRecordSchedule(r, emp, shifts, scheduleTemplates);
  const hasClockIn = Boolean(r.clock_in);
  const hasClockOut = Boolean(r.clock_out);
  const isRowFourPunch = Boolean(isFourPunchMode && (r.work_location?.is_four_punch_enabled ?? true));
  const isHoliday = holidayMap?.has(r.date);
  const isSunday = day === "Sun" || new Date(`${r.date}T00:00:00`).getDay() === 0;
  const isSaturday = day === "Sat" || new Date(`${r.date}T00:00:00`).getDay() === 6;
  const isOffScheduled = shiftTitle.includes("OFF") || totalShiftHours === 0;

  const firstWindow = windows && windows.length > 0 ? windows[0] : null;
  const scheduledStartMin = firstWindow ? parseTimeToMinutes(firstWindow.time_in) : null;
  const clockInMin = parseTimeToMinutes(r.clock_in);
  const shiftLateGrace = lateGraceMinutes ?? 15;
  const rawLateMinutes = clockInMin != null && scheduledStartMin != null ? clockInMin - scheduledStartMin : 0;
  const isDynamicLate = rawLateMinutes > shiftLateGrace;
  const dynamicLateMinutes = isDynamicLate
    ? (lateCountMode === "after_grace" ? Math.max(0, rawLateMinutes - shiftLateGrace) : rawLateMinutes)
    : 0;

  const lastWindow = windows && windows.length > 0 ? windows[windows.length - 1] : null;
  const scheduledEndMin = lastWindow ? parseTimeToMinutes(lastWindow.time_out) : null;
  const clockOutMin = parseTimeToMinutes(r.clock_out);
  const isClockOutAfterScheduledEnd = clockOutMin != null && scheduledEndMin != null && clockOutMin >= scheduledEndMin;

  const isLate = isDynamicLate || (r.status === "late" && (clockInMin == null || scheduledStartMin == null));
  const lateMinutesToDisplay = isDynamicLate ? dynamicLateMinutes : (r.late_minutes || 0);
  const isEarlyLeave = r.status === "early" || (!isClockOutAfterScheduledEnd && (
    (r.early_leave_minutes != null && r.early_leave_minutes > 0) ||
    (clockOutMin != null && scheduledEndMin != null && scheduledEndMin - clockOutMin > 0)
  ));

  const isTimeRequest = Boolean(r.notes?.includes("[Time Request]"));
  const isRejected = isTimeRequest && Boolean(
    r.notes?.toLowerCase().includes("reject") ||
    (r.status === "absent" && r.notes?.toLowerCase().includes("reject"))
  );

  // Leave outranks the absence rules: a day cleared by approved leave is not absent
  // just because there is no punch, and a pending request stays provisional.
  const leave = r.leave ?? null;
  const isOnLeave = Boolean(leave);
  // A punch on a full day of approved leave is kept but flagged for HR review.
  const clockedInDuringLeave = isClockedInDuringLeave(leave, hasClockIn || hasClockOut);

  const handleTimeRequestClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = new URL(window.location.href);
    url.searchParams.set("view", "time-requests");
    window.history.pushState({}, "", url.toString());
    window.dispatchEvent(new CustomEvent("navigate-attendance-view", { detail: "time-requests" }));
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  // Leave is not a badge here: it renders as the type-coloured LeaveRowBadge.
  const badges = isOnLeave ? [] : attendanceRowBadges({
    status: r.status,
    date: r.date,
    todayYMD,
    hasClockIn,
    hasClockOut,
    isHoliday: Boolean(isHoliday),
    isSunday,
    isSaturday,
    isOffScheduled,
    totalShiftHours,
    isLate,
    lateMinutes: lateMinutesToDisplay,
    isEarlyLeave,
    clockOutMin,
    scheduledEndMin,
    storedEarlyMinutes: r.early_leave_minutes || 0,
  });

  const locationName =
    r.work_location?.name ||
    (emp as any)?.work_locations?.name ||
    emp?.site ||
    emp?.branches?.name ||
    "Main Office";

  return (
    <tr
      className={`hover:bg-accent transition-colors border-b border-border text-xs ${
        !isOnLeave && isSunday ? "bg-purple-50/20 dark:bg-purple-950/10" : ""
      }`}
      style={leave ? leaveRowStyle(leave) : undefined}
      data-leave={leave ? `${leave.typeCode}:${leave.status}:${leave.portion}` : undefined}
    >
      <td className="hidden py-2.5 px-3 text-center sm:table-cell">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect && onToggleSelect(r.id)}
          className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
        />
      </td>

      <td className="py-4 px-2 text-center font-medium text-muted-foreground sm:py-2.5 sm:px-2.5 sm:text-left sm:font-bold">
        {index + 1}
      </td>

      <td className="py-4 px-2 whitespace-nowrap sm:py-2.5 sm:px-3">
        <p className="font-bold text-foreground text-xs">{dmy}</p>
        <span className={`inline-block px-1.5 py-0.2 text-[10.5px] font-semibold rounded border ${
          isSunday ? "bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800" : "bg-muted text-foreground border-border"
        }`}>
          {day}
        </span>
      </td>

      <AttendanceRowEmployeeCell record={r} employee={emp} onSelectRecord={onSelectRecord} />

      <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
        <p className="font-medium text-foreground text-xs truncate max-w-[150px]" title={emp?.position || emp?.role || $ui("Staff Member")}>
          {emp?.position || emp?.role || $ui("Staff Member")}
        </p>
      </td>

      <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
        <p className="font-medium text-foreground text-xs truncate max-w-[140px]" title={emp?.division || "—"}>
          {emp?.division || "—"}
        </p>
      </td>

      <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
        <p className="font-bold text-foreground uppercase tracking-tight text-xs">{emp?.department || "—"}</p>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[10.5px] font-medium text-foreground bg-muted rounded border border-border max-w-[150px] truncate" title={locationName}>
          <i className="ri-building-line text-[10.5px] text-muted-foreground shrink-0" />
          <span className="truncate">{locationName}</span>
        </span>
      </td>

      <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="text-[11px] font-semibold text-foreground flex items-center gap-1 leading-tight" title={$ui(shiftTitle)}>
            <i className="ri-calendar-schedule-line text-primary dark:text-sky-400 text-xs shrink-0" />
            <span className="truncate max-w-[200px]">{$ui(shiftTitle)}</span>
          </p>
          {isTimeRequest && (
            <span
              onClick={handleTimeRequestClick}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold text-white shadow-2xs shrink-0 select-none cursor-pointer transition-colors ${
                isRejected
                  ? "bg-red-600 hover:bg-red-700"
                  : isLate
                    ? "bg-orange-500 hover:bg-orange-600"
                    : "bg-emerald-600 hover:bg-emerald-700"
              }`}
              title={r.notes || $ui("Adjusted via Time Request ({{value0}})", { value0: (isRejected ? "Rejected" : isLate ? "Late" : "On Time") })}
            >
              <i className={`${isRejected ? "ri-close-circle-line" : "ri-history-line"} text-[10px]`} />
              <span>{isRejected ? $ui("Rejected") : $ui("Time Request")}</span>
            </span>
          )}
        </div>
        <div className="space-y-0.5 mt-1 text-[11px] text-foreground">
          {windows.map((w, i) => (
            <div key={w.id || i} className="flex items-center gap-1 leading-tight">
              <i className="ri-time-line text-muted-foreground text-[10px] shrink-0" />
              <span>{w.time_in} - {w.time_out}</span>
            </div>
          ))}
          <p className="text-[10px] font-medium text-muted-foreground leading-tight">
            {$ui(Number(totalShiftHours).toFixed(2))}{$ui("Hours")}</p>
        </div>
      </td>

      <AttendanceRowPunchCell
        record={r}
        hasClockIn={hasClockIn}
        hasClockOut={hasClockOut}
        canManage={canManage}
        onEditRecord={onEditRecord}
      />

      <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
        <div className="flex items-center gap-1 flex-wrap">
          {leave ? (
            <LeaveRowBadge leave={leave} clockedIn={clockedInDuringLeave} />
          ) : r.date <= todayYMD && badges.length > 0 ? (
            badges.map((b, idx) => (
              <StatusBadge
                key={idx}
                status={b.status}
                label={$ui(b.label)}
                size="sm"
              />
            ))
          ) : (
            <span className="text-muted-foreground/50 font-mono text-xs select-none">—</span>
          )}
        </div>
      </td>

      <AttendanceRowActions record={r} canManage={canManage} onSelectRecord={onSelectRecord} onEditRecord={onEditRecord} onDeleteRecord={onDeleteRecord} onLogTimeForEmployee={onLogTimeForEmployee} onRebuildBiometric={onRebuildBiometric} />
    </tr>
  );
});
