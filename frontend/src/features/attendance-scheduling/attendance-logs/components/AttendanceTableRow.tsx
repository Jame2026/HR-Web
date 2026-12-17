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

const MISSING_PUNCH_DETAIL_LINES: Record<string, string[]> = {
  "No Clock in / No Clock Out": ["No Clock in", "No Clock Out"],
  "No Clock in": ["No Clock in"],
  "No Clock Out": ["No Clock Out"],
};

const TIMING_CHIP_CLASS = "inline-flex h-5 w-11 shrink-0 items-center justify-center rounded-bl-[4px] rounded-tr-[4px] text-[11px] leading-none font-medium text-white";
const LATE_CHIP_COLOR = "bg-red-600";
const MISS_CHIP_COLOR = "bg-red-900 dark:bg-red-800";

const PLAIN_STATUS_TEXT_CLASS: Record<string, string> = {
  "Outside Checkout": "text-emerald-700 dark:text-emerald-400",
};

function TimingStatusChip({ chipLabel, chipColor, detailLines }: {
  readonly chipLabel: string;
  readonly chipColor: string;
  readonly detailLines: string[];
}) {
  return (
    <span className="inline-flex items-start gap-1 whitespace-nowrap font-normal text-foreground">
      <span className={`${TIMING_CHIP_CLASS} ${chipColor}`}>{chipLabel}</span>
      <span className="flex flex-col text-[13px] leading-5 font-medium tabular-nums">
        {detailLines.map((line, lineIndex) => (
          <span key={line}>{lineIndex === 0 ? ": " : ""}{line}</span>
        ))}
      </span>
    </span>
  );
}

/** Holiday and Day Off keep a light bordered chip, with diagonal 6px corners. */
const BORDERED_STATUS_CLASS: Record<string, string> = {
  "Holiday": "border border-violet-500 bg-violet-500 text-white dark:border-violet-400 dark:bg-violet-600",
  "Day Off": "border border-violet-800 bg-violet-800 text-white dark:border-violet-500 dark:bg-violet-900",
};

const NOT_WORKING_CHIP_CLASS = "border border-black bg-black text-white dark:border-neutral-600 dark:bg-neutral-800";

const STATUS_CHIP_CLASS = "inline-flex items-center rounded-bl-[6px] rounded-tr-[6px] px-2.5 py-1 text-xs font-medium";

interface NonWorkingDayDisplay {
  title: string;
  chipLabel: string;
  chipClass: string;
}

function resolveNonWorkingDayDisplay(
  isDayOff: boolean,
  isHolidayRow: boolean,
  holiday: Holiday | undefined,
  $ui: UiText
): NonWorkingDayDisplay | null {
  if (isDayOff) {
    return { title: $ui("OFF - Day Off"), chipLabel: $ui("Not Working"), chipClass: NOT_WORKING_CHIP_CLASS };
  }
  if (isHolidayRow) {
    const holidayName = holiday?.name?.trim() || $ui("Holiday");
    return { title: `${$ui("OFF")} - ${holidayName}`, chipLabel: $ui("Holiday"), chipClass: BORDERED_STATUS_CLASS["Holiday"] };
  }
  return null;
}

function withoutLeadingHourZeros(timeText: string): string {
  return timeText.replace(/\b0(\d:)/g, "$1");
}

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
              <TimingStatusChip
                key={b.label}
                chipLabel={$ui(timingLabel[1]).toUpperCase()}
                chipColor={LATE_CHIP_COLOR}
                detailLines={[$ui(timingLabel[2])]}
              />
            );
          }
          const missingPunchLines = MISSING_PUNCH_DETAIL_LINES[b.label];
          if (missingPunchLines) {
            return (
              <TimingStatusChip
                key={b.label}
                chipLabel={$ui("Miss").toUpperCase()}
                chipColor={MISS_CHIP_COLOR}
                detailLines={missingPunchLines.map((line, lineIndex) => {
                  const isLastLine = lineIndex === missingPunchLines.length - 1;
                  return isLastLine ? $ui(line) : `${$ui(line)} /`;
                })}
              />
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
                className={`${STATUS_CHIP_CLASS} ${borderedClass}`}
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

  const isDayOff = badges.some((badge) => badge.label === "Day Off");
  const isHolidayRow = badges.some((badge) => badge.label === "Holiday");
  const isNonWorkingDay = isDayOff || isHolidayRow;
  const nonWorkingDay = resolveNonWorkingDayDisplay(isDayOff, isHolidayRow, holidayMap?.get(r.date), $ui);
  const windowRepeatsTitle = windows.length === 1
    && withoutLeadingHourZeros(shiftTitle).endsWith(withoutLeadingHourZeros(`${windows[0].time_in} - ${windows[0].time_out}`));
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

      {nonWorkingDay ? (
      <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
        <p className="text-[11px] font-semibold text-foreground flex items-center gap-1 leading-tight" title={nonWorkingDay.title}>
          <i className="ri-calendar-schedule-line text-primary dark:text-sky-400 text-xs shrink-0" />
          <span className="truncate max-w-[200px]">{nonWorkingDay.title}</span>
        </p>
        <span className={`mt-1 ${STATUS_CHIP_CLASS} ${nonWorkingDay.chipClass}`}>
          {nonWorkingDay.chipLabel}
        </span>
      </td>
      ) : (
      <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="text-[11px] font-semibold text-foreground flex items-center gap-1 leading-tight" title={$ui(shiftTitle)}>
            <i className="ri-calendar-schedule-line text-primary dark:text-sky-400 text-xs shrink-0" />
            <span className="truncate max-w-[200px]">{$ui(shiftTitle)}</span>
          </p>
        </div>
        <div className="space-y-0.5 mt-1 text-[11px] text-foreground">
          {!windowRepeatsTitle && windows.map((w, i) => (
            <div key={w.id || i} className="flex items-center gap-1 leading-tight">
              <i className="ri-time-line text-muted-foreground text-[10px] shrink-0" />
              <span>{w.time_in} - {w.time_out}</span>
            </div>
          ))}
          <p className="text-[10px] font-medium text-muted-foreground leading-tight">
            {$ui(Number(totalShiftHours).toFixed(2))}{$ui("Hours")}</p>
        </div>
      </td>
      )}

      <AttendanceRowPunchCell
        record={r}
        isNonWorkingDay={isNonWorkingDay}
        hasClockIn={hasClockIn}
        hasClockOut={hasClockOut}
        canManage={canManage}
        onEditRecord={onEditRecord}
      />

      <td className="hidden py-2.5 px-3 whitespace-nowrap sm:table-cell">
        <div className="flex flex-col items-start justify-center gap-1">
          {!isNonWorkingDay && (
            <AttendanceStatusCell
              leave={leave}
              hasPunchDuringLeave={clockedInDuringLeave}
              employeeId={r.employee_id}
              date={r.date}
              todayYMD={todayYMD}
              badges={badges}
              $ui={$ui}
            />
          )}
        </div>
      </td>

      <AttendanceRowActions record={r} canManage={canManage} onSelectRecord={onSelectRecord} onEditRecord={onEditRecord} onDeleteRecord={onDeleteRecord} onLogTimeForEmployee={onLogTimeForEmployee} />
    </tr>
  );
});
