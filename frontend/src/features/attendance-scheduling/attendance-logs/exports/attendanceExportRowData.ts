import type { AttendanceRecord } from "../types";
import { formatTime, calcNetHours } from "../constants";
import { attendancePunchReasons } from "../utils/attendancePunchReasons";
import { outsideCheckoutDetails } from "../outsideCheckoutDetails";
import { formatBiometricId } from "@/lib/biometricUtils";
import { resolveRecordSchedule } from "../utils/scheduleDisplayUtils";
import type { ManagedShift } from "@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types";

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

export function formatDMY(dateStr: string): { dmy: string; day: string } {
  const dateOnly = dateStr.split("T")[0];
  const d = new Date(dateOnly + "T00:00:00");
  if (isNaN(d.getTime())) return { dmy: dateStr, day: "" };
  return {
    dmy: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`,
    day: d.toLocaleDateString("en-US", { weekday: "short" }),
  };
}

export function getExportStatus(r: AttendanceRecord): string {
  const todayYMD = new Date().toISOString().slice(0, 10);
  const hasClockIn = Boolean(r.clock_in);
  const hasClockOut = Boolean(r.clock_out);

  // Calendar rows for rest days carry status "holiday", so check the rest day first;
  // a scheduled Sunday still needs punches and falls through to the rules below.
  if (new Date(`${r.date}T00:00:00`).getDay() === 0 && !hasClockIn && !hasClockOut && !r.shift_name) return "Day Off";
  if (r.status === "holiday") return "Holiday";
  if (!hasClockIn && !hasClockOut) return r.date > todayYMD ? "Scheduled" : "No Clock in / No Clock Out";
  if (!hasClockIn) return "No Clock in";
  if (!hasClockOut && r.date < todayYMD) return "No Clock Out";
  if (!hasClockOut && r.date === todayYMD) return "Working Now";
  
  const statuses: string[] = [];
  if (r.status === "late" || (r.late_minutes && r.late_minutes > 0)) {
    statuses.push(`Late ${r.late_minutes}m`);
  }
  if (r.early_leave_minutes && r.early_leave_minutes > 0) {
    statuses.push(`Early ${r.early_leave_minutes}m`);
  }
  if (statuses.length > 0) return statuses.join(", ");

  if (r.status === "remote") return "Remote";
  if (r.status === "absent") return "Absent";
  return "";
}

export function mapRecordToExportRow(
  r: AttendanceRecord,
  index: number,
  shifts: ManagedShift[] = []
): AttendanceExportRow {
  const emp = r.employees;
  const { dmy, day } = formatDMY(r.date);
  const sched = resolveRecordSchedule(r, emp, shifts);

  const rawBio = emp?.biometric_user_id || emp?.employee_code;
  const bName = Array.isArray(emp?.branches)
    ? emp?.branches[0]?.name
    : (emp?.branches?.name || r.work_location?.name || "");
  const bioId = formatBiometricId(rawBio, bName) || "—";

  const windowsText = sched.windows.map((w) => `${w.time_in} - ${w.time_out}`).join(", ");
  const netHours = calcNetHours(r.clock_in, r.clock_out, r.break_out, r.break_in, r.hours_worked);

  return {
    no: index + 1,
    dateStr: dmy,
    dayOfWeek: day,
    employeeName: emp?.display_name?.trim() || emp?.full_name?.trim() || `${emp?.last_name || ""} ${emp?.first_name || ""}`.trim() || "Employee",
    biometricId: bioId,
    position: emp?.position || emp?.role || "Staff Member",
    division: emp?.division || "—",
    department: emp?.department || "OPERATIONS",
    location: r.work_location?.name || emp?.branches?.name || emp?.site || "Main Office",
    scheduleTitle: sched.shiftTitle,
    scheduleWindows: windowsText,
    scheduledHours: `${Number(sched.totalShiftHours).toFixed(2)} Hours`,
    clockIn: r.clock_in ? formatTime(r.clock_in) : "N/A",
    clockOut: r.clock_out ? formatTime(r.clock_out) : "N/A",
    breakOut: r.break_out ? formatTime(r.break_out) : "N/A",
    breakIn: r.break_in ? formatTime(r.break_in) : "N/A",
    workedHours: netHours !== "—" ? netHours : "0h",
    status: getExportStatus(r),
    notes: r.notes || "—",
    reason: (() => {
      const parsed = attendancePunchReasons(r.notes);
      const out = outsideCheckoutDetails(r)?.reason || "";
      const inReason = parsed.clockIn || "";
      const outReason = parsed.clockOut || out || "";
      const parts = [inReason && `In: ${inReason}`, outReason && `Out: ${outReason}`].filter(Boolean);
      return parts.length ? parts.join(" | ") : (r.notes || "—");
    })(),
    punchLocation: (() => {
      const inLoc =
        r.clock_in_latitude != null && r.clock_in_longitude != null
          ? `${r.clock_in_latitude}, ${r.clock_in_longitude}`
          : "";
      const outDetails = outsideCheckoutDetails(r);
      const outLoc =
        outDetails?.location ||
        (r.clock_out_latitude != null && r.clock_out_longitude != null
          ? `${r.clock_out_latitude}, ${r.clock_out_longitude}`
          : "");
      const parts = [inLoc && `In: ${inLoc}`, outLoc && `Out: ${outLoc}`].filter(Boolean);
      return parts.length ? parts.join(" | ") : "—";
    })(),
  };
}
