import { columnStyle } from "./recordAppearance";
import { badgeStyle, useStatusPreferences, resolveBadgeStatus } from "./attendanceStatusPreferences";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { CalendarDaysIcon } from "@heroicons/react/24/outline";
import type { AttendanceRecord, AttendanceScheduleOverride, Employee } from "../types";
import { formatDMY } from "../exports";
import type { Holiday } from "@/features/leave-holidays";
import type { ManagedShift } from "./shifts-manager/types";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
import { attendanceRowCursor } from "../utils/attendanceCursor";
import { AttendanceRowPunchCell } from "./AttendanceRowPunchCell";
import { AttendanceRowActions } from "./AttendanceRowActions";
import { AttendanceRowEmployeeCell } from "./AttendanceRowEmployeeCell";
import { useMissionDay } from "../services/attendanceMissionDays";
import { AttendanceStatusCell } from "./AttendanceStatusCell";
import { BORDERED_STATUS_CLASS, NOT_WORKING_CHIP_CLASS, STATUS_CHIP_CLASS } from "./attendanceStatusChipStyles";
import { resolveAttendanceRowStatus } from "../utils/attendanceRowStatus";

type UiText = ReturnType<typeof useAppUiText>;

interface AttendanceTableRowProps {
  record: AttendanceRecord;
  index: number;
  canManage: boolean;
  holidayMap?: Map<string, Holiday>;
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
  scheduleOverride?: AttendanceScheduleOverride;
  todayYMD: string;
  onSelectRecord: (record: AttendanceRecord) => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
  onLogTimeForEmployee?: (employeeId: string) => void;
  onOpenScheduleMenu?: (record: AttendanceRecord, position: { x: number; y: number }) => void;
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

export const AttendanceTableRow = memo(function AttendanceTableRow({
  record: r,
  index,
  canManage,
  holidayMap,
  shifts = [],
  scheduleTemplates = [],
  scheduleOverride,
  todayYMD,
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onLogTimeForEmployee,
  onOpenScheduleMenu,
}: AttendanceTableRowProps) {
  const $ui = useAppUiText();
  const preferences = useStatusPreferences();
  const { columns, hiddenColumns } = preferences;
  const show = (name: NonNullable<typeof hiddenColumns>[number]) => !hiddenColumns?.includes(name);
  const emp = r.employees;
  const { dmy, day } = formatDMY(r.date);
  const {
    schedule: { shiftTitle, windows, totalShiftHours },
    hasClockIn, hasClockOut, isSunday, leave, clockedInDuringLeave, badges, isDayOff, isHolidayRow, isNonWorkingDay,
  } = resolveAttendanceRowStatus(r, { shifts, scheduleTemplates, scheduleOverride, holidayMap, todayYMD });
  const mission = useMissionDay(r.employee_id, r.date);
  const requestStatus = leave ? "Leave" : undefined;
  const badgeStatus = mission ? "Mission" : resolveBadgeStatus(badges[0]?.label ?? "");
  const status = requestStatus ?? badgeStatus;
  const scheduleStyle = isDayOff ? undefined : badgeStyle(status && preferences[status]);
  const dayStatus = isDayOff ? "Not Working" : "Holiday";
  const nonWorkingDay = resolveNonWorkingDayDisplay(isDayOff, isHolidayRow, holidayMap?.get(r.date), $ui);
  const windowRepeatsTitle = windows.length === 1
    && withoutLeadingHourZeros(shiftTitle).endsWith(withoutLeadingHourZeros(`${windows[0].time_in} - ${windows[0].time_out}`));
  const locationName = resolveLocationName(r, emp);

  const sundayTint = isSunday ? " bg-blue-50/50 dark:bg-blue-950/15" : "";

  const handleScheduleCellClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    onOpenScheduleMenu?.(r, { x: rect.left, y: rect.bottom + 4 });
  };

  const scheduleCellContent = nonWorkingDay ? (
    <>
      <span style={columnStyle(columns?.Schedules)} className="text-[11px] font-semibold text-foreground flex items-center gap-1 min-w-0 leading-tight" title={nonWorkingDay.title}>
        <CalendarDaysIcon aria-hidden="true" className="size-3.5 shrink-0 text-primary dark:text-sky-400" />
        <span style={scheduleStyle} className="truncate min-w-0">{nonWorkingDay.title}</span>
      </span>
      <span style={badgeStyle(preferences[dayStatus])} className={`mt-1 max-w-full truncate ${STATUS_CHIP_CLASS} ${nonWorkingDay.chipClass}`}>
        {preferences.labels?.[dayStatus] ?? nonWorkingDay.chipLabel}
      </span>
    </>
  ) : (
    <>
      <span className="flex items-center gap-1.5 min-w-0">
        <span style={columnStyle(columns?.Schedules)} className="text-[11px] font-semibold text-foreground flex items-center gap-1 min-w-0 leading-tight" title={$ui(shiftTitle)}>
          <CalendarDaysIcon aria-hidden="true" className="size-3.5 shrink-0 text-primary dark:text-sky-400" />
          <span className="truncate min-w-0">{$ui(shiftTitle)}</span>
        </span>
      </span>
      <span className="block space-y-0.5 mt-1 text-[10.5px] xl:text-[11px] text-foreground">
        {!windowRepeatsTitle && windows.map((w, i) => (
          <span key={w.id || i} className="flex items-center gap-1 leading-tight min-w-0">
            <i className="ri-time-line text-muted-foreground text-[10px] shrink-0" />
            <span className="truncate">{w.time_in} - {w.time_out}</span>
          </span>
        ))}
        <span className="block text-[10px] font-medium text-muted-foreground leading-tight">
          {$ui(Number(totalShiftHours).toFixed(2))}{$ui("Hours")}
        </span>
      </span>
    </>
  );

  return (
    <tr
      className={`border-b border-border text-xs${sundayTint}`}
      data-no-row-hover
      style={{ cursor: attendanceRowCursor }}
      data-leave={leave ? `${leave.typeCode}:${leave.status}:${leave.portion}` : undefined}
    >
      {show("No.") && <td style={columnStyle(columns?.["No."])} className="py-4 px-3 text-center font-medium text-muted-foreground sm:py-2.5 sm:px-3 sm:font-bold">
        {index + 1}
      </td>}

      {show("Date") && <td className="py-4 px-2 overflow-hidden sm:py-2.5 sm:px-2">
        <p style={columnStyle(columns?.Date)} className="font-bold text-foreground text-xs truncate">{dmy}</p>
        <span className={`inline-block px-1.5 py-0.2 text-[10.5px] font-semibold rounded border ${
          isSunday ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800" : "bg-muted text-foreground border-border"
        }`}>
          {day}
        </span>
      </td>}

      <AttendanceRowEmployeeCell record={r} employee={emp} onSelectRecord={onSelectRecord} />

      {show("Position") && <td className="hidden py-2.5 px-2 overflow-hidden sm:table-cell">
        <p style={columnStyle(columns?.Position)} className="font-medium text-foreground text-xs truncate w-full" title={emp?.position || emp?.role || $ui("Staff Member")}>
          {emp?.position || emp?.role || $ui("Staff Member")}
        </p>
      </td>}

      {show("Division") && <td className="hidden py-2.5 px-2 overflow-hidden sm:table-cell">
        <p style={columnStyle(columns?.Division)} className="font-medium text-foreground text-xs truncate w-full" title={emp?.division || "—"}>
          {emp?.division || "—"}
        </p>
      </td>}

      {show("Department") && <td className="hidden py-2.5 px-2 overflow-hidden sm:table-cell">
        <p style={columnStyle(columns?.Department)} className="font-bold text-foreground uppercase tracking-tight text-xs truncate w-full" title={emp?.department || "—"}>{emp?.department || "—"}</p>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[10.5px] font-medium text-foreground bg-muted rounded border border-border max-w-full truncate" title={locationName}>
          <i className="ri-building-line text-[10.5px] text-muted-foreground shrink-0" />
          <span className="truncate">{locationName}</span>
        </span>
      </td>}

      {show("Schedules") && <td className="hidden py-2.5 pl-2 pr-0.5 overflow-hidden sm:table-cell">
        {onOpenScheduleMenu ? (
          <button
            type="button"
            onClick={handleScheduleCellClick}
            aria-label={$ui("Edit Schedule")}
            title={$ui("Edit Schedule")}
            className="w-full min-w-0 text-left rounded-md cursor-pointer hover:bg-blue-50/60 dark:hover:bg-blue-950/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            {scheduleCellContent}
          </button>
        ) : scheduleCellContent}
      </td>}

      {show("Clock In-Out") && <AttendanceRowPunchCell
        record={r}
        isNonWorkingDay={isNonWorkingDay}
        hasClockIn={hasClockIn}
        hasClockOut={hasClockOut}
        canManage={canManage}
        onEditRecord={onEditRecord}
      />}

      {show("Status") && <td className="hidden py-2.5 pl-0.5 pr-2 overflow-hidden sm:table-cell">
        <div className="flex flex-col items-start justify-center gap-1 min-w-0">
          {(!isNonWorkingDay || leave) && (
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
      </td>}

      <AttendanceRowActions record={r} canManage={canManage} onSelectRecord={onSelectRecord} onEditRecord={onEditRecord} onDeleteRecord={onDeleteRecord} onLogTimeForEmployee={onLogTimeForEmployee} />
    </tr>
  );
});
