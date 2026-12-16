import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import type { AttendanceRecord, Employee } from "../types";
import { formatDMY } from "../exports";
import type { Holiday } from "@/features/leave-holidays";
import type { ManagedShift } from "./shifts-manager/types";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
import { resolveRecordSchedule } from "../utils/scheduleDisplayUtils";
import type { ResolvedShiftSchedule } from "../utils/scheduleTypes";
import { attendanceRowCursor } from "../utils/attendanceCursor";
import { attendanceTiming } from "../utils/attendanceTiming";
import { parseTimeToMinutes } from "../constants";
import { AttendanceRowPunchCell } from "./AttendanceRowPunchCell";
import { AttendanceRowActions } from "./AttendanceRowActions";
import { AttendanceRowEmployeeCell } from "./AttendanceRowEmployeeCell";
import { LeaveRowBadge } from "./LeaveRowBadge";
import { MissionRowBadge } from "./MissionRowBadge";
import { useMissionDay } from "../services/attendanceMissionDays";
import { clockedInDuringLeave as isClockedInDuringLeave } from "../services/attendanceLeaveIndex";
import { attendanceRowBadges, type AttendanceRowBadge } from "../utils/attendanceRowBadges";
import { outsideCheckoutDetails } from "../outsideCheckoutDetails";

type UiText = ReturnType<typeof useAppUiText>;
type ScheduleWindow = ResolvedShiftSchedule["windows"][number];

interface AttendanceTableRowProps {
  record: AttendanceRecord;
  index: number;
  canManage: boolean;
  holidayMap?: Map<string, Holiday>;
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
  todayYMD: string;
  onSelectRecord: (record: AttendanceRecord) => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
  onLogTimeForEmployee?: (employeeId: string) => void;
}

function resolveWindowEdges(windows: ScheduleWindow[] | undefined) {
  if (!windows || windows.length === 0) return { firstWindow: null, lastWindow: null };
  return { firstWindow: windows[0], lastWindow: windows.at(-1) ?? null };
}

function resolveLocationName(r: AttendanceRecord, emp: Employee | undefined): string {
  return (
    r.work_location?.name ||
    (emp as any)?.work_locations?.name ||
    emp?.site ||
    emp?.branches?.name ||
    "Main Office"
  );
}

const PLAIN_STATUS_TEXT_CLASS: Record<string, string> = {
  "No Clock in / No Clock Out": "text-red-600 dark:text-red-400",
  "No Clock in": "text-red-600 dark:text-red-400",
  "No Clock Out": "text-red-600 dark:text-red-400",
  "Outside Checkout": "text-emerald-700 dark:text-emerald-400",
};

/** Holiday and Day Off keep a light bordered chip, with diagonal 6px corners. */
const BORDERED_STATUS_CLASS: Record<string, string> = {
  "Holiday": "border border-violet-500 bg-violet-500 text-white dark:border-violet-400 dark:bg-violet-600",
  "Day Off": "border border-violet-800 bg-violet-800 text-white dark:border-violet-500 dark:bg-violet-900",
};

/** Leave takes priority, then a mission that day; otherwise show attendance status badges. */
export function AttendanceStatusCell({
  leave, hasPunchDuringLeave, date, todayYMD, badges, $ui, employeeId,
}: {
  /** Set to show the employee's mission that day (from the attendance mission days). */
  readonly employeeId?: string;
  readonly leave: AttendanceRecord["leave"];
  readonly hasPunchDuringLeave: boolean;
  readonly date: string;
  readonly todayYMD: string;
  readonly badges: AttendanceRowBadge[];
  readonly $ui: UiText;
}) {
  const mission = useMissionDay(employeeId, date);
  if (leave) return <LeaveRowBadge leave={leave} hasPunchDuringLeave={hasPunchDuringLeave} />;
  if (mission) return <MissionRowBadge mission={mission} />;
  if (date <= todayYMD && badges.length > 0) {
    return (
      <>
        {badges.map((b) => {
          const timingLabel = /^(Late|Early):\s*(.*)$/.exec(b.label);
          if (timingLabel) {
            return (
              <span key={b.label} className="inline-flex items-center gap-1 whitespace-nowrap font-normal text-foreground">
                <span className="inline-flex h-5 w-11 shrink-0 items-center justify-center rounded-bl-[4px] rounded-tr-[4px] bg-red-600 text-[11px] leading-none font-medium text-white">{$ui(timingLabel[1]).toUpperCase()}</span>
                <span className="text-[13px] leading-5 font-medium tabular-nums">: {$ui(timingLabel[2])}</span>
              </span>
            );
          }
          const plainTextClass = PLAIN_STATUS_TEXT_CLASS[b.label];
          if (plainTextClass) {
            return <span key={b.label} className={`text-xs font-medium ${plainTextClass}`}>{$ui(b.label)}</span>;
          }
          const borderedClass = BORDERED_STATUS_CLASS[b.label];
          if (borderedClass) {
            return (
              <span
                key={b.label}
                className={`inline-flex items-center rounded-bl-[6px] rounded-tr-[6px] px-2.5 py-1 text-xs font-medium ${borderedClass}`}
              >
                {$ui(b.label)}
              </span>
            );
          }
          return <StatusBadge key={b.label} status={b.status} label={$ui(b.label)} size="sm" className="[&>span:first-child]:hidden" />;
        })}
      </>
    );
  }
  return <span className="text-muted-foreground/50 font-mono text-xs select-none">—</span>;
}

export const AttendanceTableRow = memo(function AttendanceTableRow({
  record: r,
  index,
  canManage,
  holidayMap,
  shifts = [],
  scheduleTemplates = [],
  todayYMD,
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onLogTimeForEmployee,
}: AttendanceTableRowProps) {
  const $ui = useAppUiText();
  const emp = r.employees;
  const { dmy, day } = formatDMY(r.date);
  const { shiftTitle, windows, totalShiftHours, lateGraceMinutes, earlyLeaveGraceMinutes, lateCountMode } = resolveRecordSchedule(r, emp, shifts, scheduleTemplates);
  const hasClockIn = Boolean(r.clock_in);
  const hasClockOut = Boolean(r.clock_out);
  const isHoliday = holidayMap?.has(r.date);
  const isSunday = day === "Sun" || new Date(`${r.date}T00:00:00`).getDay() === 0;
  const isSaturday = day === "Sat" || new Date(`${r.date}T00:00:00`).getDay() === 6;
  const isOffScheduled = shiftTitle.includes("OFF") || totalShiftHours === 0;

  const { firstWindow, lastWindow } = resolveWindowEdges(windows);
  const { isLate, lateMinutes, isEarlyLeave, earlyMinutes, clockOutMin, scheduledEndMin } = attendanceTiming({
    start: firstWindow ? parseTimeToMinutes(firstWindow.time_in) : null,
    end: lastWindow ? parseTimeToMinutes(lastWindow.time_out) : null,
    clockIn: parseTimeToMinutes(r.clock_in), clockOut: parseTimeToMinutes(r.clock_out),
    lateGrace: lateGraceMinutes ?? (r.work_location as any)?.late_grace_minutes ?? (emp?.branches as any)?.late_grace_minutes,
    earlyGrace: earlyLeaveGraceMinutes ?? (r.work_location as any)?.early_leave_grace_minutes ?? (emp?.branches as any)?.early_leave_grace_minutes,
    lateCountMode, lateExempt: r.late_exempt,
    storedLate: r.late_minutes, storedEarly: r.early_leave_minutes || 0, status: r.status, isOff: isOffScheduled,
  });

  // Leave outranks the absence rules: a day cleared by approved leave is not absent
  // just because there is no punch, and a pending request stays provisional.
  const leave = r.leave ?? null;
  const isOnLeave = Boolean(leave);
  // A punch on a full day of approved leave is kept but flagged for HR review.
  const clockedInDuringLeave = isClockedInDuringLeave(leave, hasClockIn || hasClockOut);

  // Leave is not a badge here: it renders as the light-blue LeaveRowBadge.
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
    lateMinutes,
    isEarlyLeave,
    clockOutMin,
    scheduledEndMin,
    storedEarlyMinutes: earlyMinutes,
    earlyMinutes,
    isOutsideCheckoutOnly: !hasClockIn && Boolean(outsideCheckoutDetails(r)),
  });

  const locationName = resolveLocationName(r, emp);

  const sundayTint = isSunday ? " bg-blue-50/50 dark:bg-blue-950/15" : "";
  const rowClassName = `hover:bg-accent${sundayTint}`;

  return (
    <tr
      className={`transition-colors border-b border-border text-xs ${rowClassName}`}
      style={{ cursor: attendanceRowCursor }}
      data-leave={leave ? `${leave.typeCode}:${leave.status}:${leave.portion}` : undefined}
    >
      <td className="py-4 px-2 text-center font-medium text-muted-foreground sm:py-2.5 sm:px-2.5 sm:text-left sm:font-bold">
        {index + 1}
      </td>

      <td className="py-4 px-2 whitespace-nowrap sm:py-2.5 sm:px-3">
        <p className="font-bold text-foreground text-xs">{dmy}</p>
        <span className={`inline-block px-1.5 py-0.2 text-[10.5px] font-semibold rounded border ${
          isSunday ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800" : "bg-muted text-foreground border-border"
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
        <div className="flex flex-col items-start justify-center gap-1">
          <AttendanceStatusCell
            leave={leave}
            hasPunchDuringLeave={clockedInDuringLeave}
            employeeId={r.employee_id}
            date={r.date}
            todayYMD={todayYMD}
            badges={badges}
            $ui={$ui}
          />
        </div>
      </td>

      <AttendanceRowActions record={r} canManage={canManage} onSelectRecord={onSelectRecord} onEditRecord={onEditRecord} onDeleteRecord={onDeleteRecord} onLogTimeForEmployee={onLogTimeForEmployee} />
    </tr>
  );
});
