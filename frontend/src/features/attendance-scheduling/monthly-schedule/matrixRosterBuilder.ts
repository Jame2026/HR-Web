import type { DayColumn, EmployeeRosterRow, CellScheduleData } from "./types";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName } from "@/features/attendance-scheduling/attendance-logs/utils/employeeNameUtils";

interface BuildRosterParams {
  rawEmployees: any[];
  templateAssignments: Record<string, any>;
  templatesById: Record<string, any>;
  dayColumns: DayColumn[];
  attendanceRecords: Record<string, any>;
  scheduleOverridesByEmpDate: Record<string, string>;
  hoursByCode?: ReadonlyMap<string, number>;
  shiftAssignmentsByEmpDate?: Record<string, string>;
}

interface Punch {
  status?: string;
  clock_in?: string;
  clock_out?: string;
  hours_worked?: number | string;
}

function workedHours(punch?: Punch) {
  const hours = Number(punch?.hours_worked);
  if (hours > 0) return Number(hours.toFixed(2));
  if (!punch?.clock_in) return 0;
  if (!punch.clock_out) return 4;
  const [startHour, startMinute] = punch.clock_in.split(":").map(Number);
  const [endHour, endMinute] = punch.clock_out.split(":").map(Number);
  const minutes = (endHour - startHour) * 60 + endMinute - startMinute;
  return Number(((minutes < 0 ? minutes + 1440 : minutes) / 60).toFixed(2));
}

function attendanceSummary(col: DayColumn, shift: string, today: string, punch?: Punch):
  Pick<CellScheduleData, "status" | "tooltipText"> {
  if (shift === "OFF") {
    const name = col.holidayName || "Public Holiday";
    return { status: "off", tooltipText: col.isHoliday ? name + " (Rest Day)" : "Rest Day" };
  }
  if (col.dateString > today) return { status: "future", tooltipText: "Shift: " + shift };
  if (punch?.clock_in) {
    const suffix = punch.clock_out ? " - " + punch.clock_out : "";
    return { status: punch.status === "late" ? "late" : "present", tooltipText: "Clock in: " + punch.clock_in + suffix };
  }
  if (col.dateString < today) return { status: "absent", tooltipText: "Absent (Missed Shift)" };
  return { status: "no_clock_in", tooltipText: "Not clocked in yet" };
}

function dailyHours(scheduledHours: number | null, date: string, today: string, punch?: Punch) {
  if (!scheduledHours || date > today) return { scheduledHours, clockedHours: null, lostHours: null };
  const clockedHours = workedHours(punch);
  const complete = date < today || punch?.clock_out;
  const lostHours = complete ? Number(Math.max(0, scheduledHours - clockedHours).toFixed(2)) : 0;
  return { scheduledHours, clockedHours, lostHours };
}

export function buildRosterRows({
  rawEmployees,
  templateAssignments,
  templatesById,
  dayColumns,
  attendanceRecords,
  scheduleOverridesByEmpDate,
  hoursByCode,
  shiftAssignmentsByEmpDate = {},
}: BuildRosterParams): EmployeeRosterRow[] {
  const today = new Date().toISOString().slice(0, 10);
  return rawEmployees.map((emp, empIdx) => {
    const templateId = templateAssignments[emp.id];
    const template = templateId ? templatesById[templateId] : null;
    const hasTemplate = Boolean(template?.days);

    const hasAnyOverride = Object.keys(scheduleOverridesByEmpDate).some((k) =>
      k.startsWith(`${emp.id}_`)
    );
    const hasAnyDbAssign = Object.keys(shiftAssignmentsByEmpDate).some((k) =>
      k.startsWith(`${emp.id}_`)
    );

    const hasSchedule = Boolean(hasTemplate || hasAnyOverride || hasAnyDbAssign);

    const dailySchedules: Record<string, CellScheduleData> = {};

    dayColumns.forEach((col) => {
      const overrideKey = `${emp.id}_${col.dateString}`;
      const scheduleOverride = scheduleOverridesByEmpDate[overrideKey];
      const dbAssignedShift = shiftAssignmentsByEmpDate[overrideKey];

      const dateObj = new Date(col.dateString);
      const dayOfWeek = dateObj.getDay();
      const dayKeyMap = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const dayKey = dayKeyMap[dayOfWeek];

      const baseShift = scheduleOverride || dbAssignedShift || template?.days?.[dayKey] || "OFF";
      const prefix = col.isHoliday && col.holidayCode ? col.holidayCode + "_" : "";
      const att = attendanceRecords[overrideKey];
      const isLeave = !scheduleOverride && /^(AL|SST|VST|LEAVE|ML|SL)/i.test(baseShift);
      const isOff = baseShift === "OFF";
      const hours = hoursByCode?.get(baseShift) ?? (dayOfWeek === 6 ? 4 : 8);
      const scheduled = isOff ? 0 : hours;

      dailySchedules[col.dateString] = {
        shiftCode: prefix + baseShift,
        isOff,
        isHoliday: col.isHoliday,
        holidayPrefix: col.holidayCode,
        ...attendanceSummary(col, baseShift, today, att),
        clockIn: att?.clock_in,
        clockOut: att?.clock_out,
        ...dailyHours(isLeave ? null : scheduled, col.dateString, today, att),
        leaveCode: isLeave ? baseShift : null,
      };
    });

    const bioId = formatBiometricId(emp.biometric_user_id, emp.branches?.name);
    const displayId = bioId || emp.employee_code || "";

    return {
      id: emp.id,
      employeeCode: displayId || String(1000 + empIdx),
      displayId: displayId || undefined,
      name: getAttendanceEmployeeName(emp),
      role: emp.role || "Staff",
      department: emp.department || "Operations",
      avatarUrl: emp.avatar_url,
      templateTitle: template?.title || (hasSchedule ? "Custom Assignment" : "No Schedule Template"),
      dailySchedules,
      hasSchedule,
    };
  });
}
