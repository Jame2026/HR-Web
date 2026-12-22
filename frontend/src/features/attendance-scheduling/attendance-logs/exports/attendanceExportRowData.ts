import type { AttendanceRecord, AttendanceScheduleOverride } from "../types";
import { formatTime, calcNetHours } from "../constants";
import { attendancePunchReasons } from "../utils/attendancePunchReasons";
import { outsideCheckoutDetails } from "../outsideCheckoutDetails";
import { formatBiometricId } from "@/lib/biometricUtils";
import { resolveAttendanceRowStatus, type AttendanceRowStatusContext } from "../utils/attendanceRowStatus";
import { missionDayKey, type MissionDayEntry } from "../services/attendanceMissionDays";
import { attendanceExportStatus, nonWorkingScheduleTitle } from "./attendanceExportStatus";

export interface AttendanceExportRow {
  no: number;
  dateStr: string;
  dayOfWeek: string;
  employeeName: string;
  biometricId: string;
  position: string;
  division: string;
  department: string;
  location: string;
  scheduleTitle: string;
  scheduleWindows: string;
  scheduledHours: string;
  clockIn: string;
  clockOut: string;
  breakOut: string;
  breakIn: string;
  workedHours: string;
  status: string;
  notes: string;
  reason: string;
  punchLocation: string;
}

export interface AttendanceExportContext extends Omit<AttendanceRowStatusContext, "todayYMD"> {
  todayYMD?: string;
  scheduleOverrideMap?: Map<string, AttendanceScheduleOverride>;
  missionDays?: Map<string, MissionDayEntry>;
}

export function formatDMY(dateStr: string): { dmy: string; day: string } {
  const dateOnly = dateStr.split("T")[0];
  const d = new Date(dateOnly + "T00:00:00");
  if (isNaN(d.getTime())) return { dmy: dateStr, day: "" };
  return {
    dmy: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`,
    day: d.toLocaleDateString("en-US", { weekday: "short" }),
  };
}

function punchText(value: string | null | undefined, isNonWorkingDay: boolean): string {
  if (isNonWorkingDay) return "N/A";
  return value ? formatTime(value) : "—";
}

function punchReasonText(r: AttendanceRecord): string {
  const parsed = attendancePunchReasons(r.notes);
  const outReason = parsed.clockOut || outsideCheckoutDetails(r)?.reason || "";
  const parts = [parsed.clockIn && `In: ${parsed.clockIn}`, outReason && `Out: ${outReason}`].filter(Boolean);
  return parts.length ? parts.join(" | ") : (r.notes || "—");
}

function punchLocationText(r: AttendanceRecord): string {
  const inLoc = r.clock_in_latitude != null && r.clock_in_longitude != null ? `${r.clock_in_latitude}, ${r.clock_in_longitude}` : "";
  const outLoc = outsideCheckoutDetails(r)?.location
    || (r.clock_out_latitude != null && r.clock_out_longitude != null ? `${r.clock_out_latitude}, ${r.clock_out_longitude}` : "");
  const parts = [inLoc && `In: ${inLoc}`, outLoc && `Out: ${outLoc}`].filter(Boolean);
  return parts.length ? parts.join(" | ") : "—";
}

export function mapRecordToExportRow(
  r: AttendanceRecord,
  index: number,
  context: AttendanceExportContext = {}
): AttendanceExportRow {
  const todayYMD = context.todayYMD ?? new Date().toISOString().slice(0, 10);
  const emp = r.employees;
  const { dmy, day } = formatDMY(r.date);
  const scheduleOverride = context.scheduleOverrideMap?.get(r.employee_id + "_" + r.date.slice(0, 10)) ?? context.scheduleOverride;
  const rowStatus = resolveAttendanceRowStatus(r, { ...context, scheduleOverride, todayYMD });
  const { schedule, isDayOff, isHolidayRow, isNonWorkingDay } = rowStatus;
  const mission = r.employee_id ? context.missionDays?.get(missionDayKey(r.employee_id, r.date)) ?? null : null;

  const rawBio = emp?.biometric_user_id || emp?.employee_code;
  const branchName = Array.isArray(emp?.branches)
    ? emp?.branches[0]?.name
    : (emp?.branches?.name || r.work_location?.name || "");
  const netHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked);

  return {
    no: index + 1,
    dateStr: dmy,
    dayOfWeek: day,
    employeeName: emp?.display_name?.trim() || emp?.full_name?.trim() || `${emp?.last_name || ""} ${emp?.first_name || ""}`.trim() || "Employee",
    biometricId: formatBiometricId(rawBio, branchName) || "—",
    position: emp?.position || emp?.role || "Staff Member",
    division: emp?.division || "—",
    department: emp?.department || "OPERATIONS",
    location: r.work_location?.name || emp?.branches?.name || emp?.site || "Main Office",
    scheduleTitle: nonWorkingScheduleTitle(isDayOff, isHolidayRow, rowStatus.holiday?.name) ?? schedule.shiftTitle,
    scheduleWindows: schedule.windows.map((w) => `${w.time_in} - ${w.time_out}`).join(", "),
    scheduledHours: `${Number(schedule.totalShiftHours).toFixed(2)} Hours`,
    clockIn: punchText(r.clock_in, isNonWorkingDay),
    clockOut: punchText(r.clock_out, isNonWorkingDay),
    breakOut: punchText(r.break_out, isNonWorkingDay),
    breakIn: punchText(r.break_in, isNonWorkingDay),
    workedHours: netHours !== "—" ? netHours : "0h",
    status: attendanceExportStatus({
      date: r.date,
      todayYMD,
      leave: rowStatus.leave,
      clockedInDuringLeave: rowStatus.clockedInDuringLeave,
      mission,
      badges: rowStatus.badges,
      isDayOff,
      isHolidayRow,
    }),
    notes: r.notes || "—",
    reason: punchReasonText(r),
    punchLocation: punchLocationText(r),
  };
}
