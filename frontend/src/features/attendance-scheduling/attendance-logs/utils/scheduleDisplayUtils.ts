import type { AttendanceRecord, AttendanceScheduleOverride, Employee } from "../types";
import type { ManagedShift } from "@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
import { resolveTemplateForEmployeeDate } from "@/features/attendance-scheduling/schedule-templates/assignmentOwnership";
import { getCachedScheduleTemplates } from "./scheduleCache";
import { buildResolvedShift, formatWindowTime, parseShiftCodeToSchedule, time12To24 } from "./shiftScheduleUtils";
import { resolveEmployeeDailySchedule } from "./employeeDailySchedule";
import { attendanceTiming } from "./attendanceTiming";
import type { ResolvedDailySchedule, ResolvedShiftSchedule } from "./scheduleTypes";

const DEFAULT_SINGLE_WEEKDAY_WINDOWS = [
  { id: "1", time_in: "08:00 AM", time_out: "05:00 PM", total_work_hours: 8.0 },
];

const DEFAULT_SPLIT_WEEKDAY_WINDOWS = [
  { id: "1", time_in: "08:00 AM", time_out: "12:00 PM", total_work_hours: 4.0 },
  { id: "2", time_in: "01:00 PM", time_out: "05:00 PM", total_work_hours: 4.0 },
];

function hasLunchBreakPunches(r: AttendanceRecord | any): boolean {
  return Boolean(r?.break_out || r?.break_in);
}

function resolveOffSchedule(): ResolvedShiftSchedule {
  return {
    shiftCode: "OFF",
    shiftTitle: "OFF (Rest Day)",
    windows: [],
    totalShiftHours: 0,
  };
}

function resolveOverrideSchedule(
  override: AttendanceScheduleOverride | undefined,
  shifts: ManagedShift[],
): ResolvedShiftSchedule | null {
  if (!override || override.state === "clear") return null;
  if (override.state === "off") return resolveOffSchedule();
  if (override.state !== "shift") return null;

  if (override.shift_id) {
    const matchedShift = shifts.find((shift) => shift.id === override.shift_id);
    if (matchedShift) return buildResolvedShift(matchedShift);
  }

  const savedShift = override.shift;
  if (!savedShift) return null;

  const start = formatWindowTime(savedShift.start_time);
  const end = formatWindowTime(savedShift.end_time);
  const managedShift = {
    id: savedShift.id,
    code: savedShift.code || "",
    name: savedShift.name,
    time_display: start && end ? `${start} - ${end}` : "",
    color: savedShift.color || "#2563EB",
    total_work_hours: savedShift.required_hours ?? 8,
    is_overnight: savedShift.is_overnight ?? undefined,
    time_table: Array.isArray(savedShift.time_table) ? savedShift.time_table as ManagedShift["time_table"] : [],
    late_grace_minutes: savedShift.late_grace_minutes ?? undefined,
    early_leave_grace_minutes: savedShift.early_leave_grace_minutes ?? undefined,
    notes: savedShift.notes,
  } as ManagedShift & { notes?: string | null };
  return buildResolvedShift(managedShift);
}

function resolveTemplateShift(shiftVal: string, shifts: ManagedShift[]): ResolvedShiftSchedule {
  // Match against shifts list
  const matchedTmplShift = shifts.find((s) => {
    if (s.id === shiftVal) return true;
    if (s.code && s.code.toLowerCase() === shiftVal.toLowerCase()) return true;
    if (s.name && s.name.toLowerCase() === shiftVal.toLowerCase()) return true;
    let extraCode = "";
    if ((s as any).notes) {
      try {
        const parsed = typeof (s as any).notes === "object" ? (s as any).notes : JSON.parse((s as any).notes);
        if (parsed?.code) extraCode = parsed.code;
      } catch {
        // ignore
      }
    }
    return extraCode && extraCode.toLowerCase() === shiftVal.toLowerCase();
  });

  if (matchedTmplShift) {
    return buildResolvedShift(matchedTmplShift);
  }

  // Fallback: parse shiftVal directly if it's 4 digits
  const parsedCode = parseShiftCodeToSchedule(shiftVal);
  if (parsedCode) {
    return parsedCode;
  }

  return {
    shiftCode: shiftVal,
    shiftTitle: shiftVal,
    windows: [{ id: "1", time_in: "08:00 AM", time_out: "05:00 PM", total_work_hours: 8.0 }],
    totalShiftHours: 8.0,
  };
}

function resolveTemplateSchedule(
  r: AttendanceRecord, emp: Employee | undefined, shifts: ManagedShift[], scheduleTemplates: ScheduleTemplate[],
): ResolvedShiftSchedule | null {
  // 2. Employee assigned Schedule Template
  const empId = emp?.id || r.employee_id;
  if (empId) {
    const templates = (scheduleTemplates && scheduleTemplates.length > 0)
      ? scheduleTemplates
      : getCachedScheduleTemplates();

    const assignedTemplate = resolveTemplateForEmployeeDate(
      templates,
      empId,
      (r.date || "").slice(0, 10),
    );

    if (assignedTemplate && assignedTemplate.days) {
      const recDate = new Date(`${(r.date || "").slice(0, 10)}T00:00:00`);
      const dayIndex = recDate.getDay(); // 0 = sun, 1 = mon, ..., 6 = sat
      const dayKeys: Array<keyof ScheduleTemplate["days"]> = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const dayKey = dayKeys[dayIndex];
      const shiftVal = assignedTemplate.days[dayKey]?.trim();

      if (shiftVal) {
        if (shiftVal.toUpperCase() === "OFF") {
          return {
            shiftCode: "OFF",
            shiftTitle: "OFF (Rest Day)",
            windows: [],
            totalShiftHours: 0,
          };
        }

        return resolveTemplateShift(shiftVal, shifts);
      }
    }
  }

  return null;
}

export function resolveRecordSchedule(
  r: AttendanceRecord | any,
  emp: Employee | undefined,
  shifts: ManagedShift[] = [],
  scheduleTemplates: ScheduleTemplate[] = [],
  scheduleOverride?: AttendanceScheduleOverride
): ResolvedShiftSchedule {
  // 0. Persisted per-day override from the attendance schedule editor.
  const overrideSchedule = resolveOverrideSchedule(scheduleOverride, shifts);
  if (overrideSchedule) return overrideSchedule;

  // 1. Explicit shift attached to the record
  const recShiftId = (r as any).shift_id;
  const recShiftCode = (r as any).shift_code;
  if (recShiftId || recShiftCode) {
    const matchedRecordShift = shifts.find((s) => {
      if (recShiftId && s.id === recShiftId) return true;
      if (recShiftCode && s.code?.toLowerCase() === String(recShiftCode).toLowerCase()) return true;
      return false;
    });

    if (matchedRecordShift) {
      return buildResolvedShift(matchedRecordShift);
    }
  }

  const templateSchedule = resolveTemplateSchedule(r, emp, shifts, scheduleTemplates);
  if (templateSchedule) return templateSchedule;

  // 3. Employee's direct shift_id fallback
  const empShiftId = (emp as any)?.shift_id;
  if (empShiftId) {
    const matchedEmpShift = shifts.find((s) => s.id === empShiftId);
    if (matchedEmpShift) {
      return buildResolvedShift(matchedEmpShift);
    }
  }

  // 4. Company default schedule:
  // Sunday: OFF (0.00 Hours)
  // Saturday: 08:00 AM - 12:00 PM (4.00 Hours)
  // Monday - Friday: 08:00 AM - 05:00 PM (8.00 Hours, with lunch break deducted)
  const recordDate = new Date(`${(r.date || "").slice(0, 10)}T00:00:00`);
  const isSunday = recordDate.getDay() === 0;
  const isSaturday = recordDate.getDay() === 6;

  if (isSunday) {
    return {
      shiftCode: "OFF",
      shiftTitle: "OFF (Rest Day)",
      windows: [],
      totalShiftHours: 0,
    };
  }

  if (isSaturday) {
    return withShiftPageLabel({
      shiftCode: "0812",
      shiftTitle: "08:00 AM - 12:00 PM",
      windows: [{ id: "1", time_in: "08:00 AM", time_out: "12:00 PM", total_work_hours: 4.0 }],
      totalShiftHours: 4.0,
    }, shifts, false);
  }

  return withShiftPageLabel({
    shiftCode: "",
    shiftTitle: "08:00 AM - 05:00 PM",
    windows: hasLunchBreakPunches(r) ? DEFAULT_SPLIT_WEEKDAY_WINDOWS : DEFAULT_SINGLE_WEEKDAY_WINDOWS,
    totalShiftHours: 8.0,
  }, shifts, hasLunchBreakPunches(r));
}

function shiftSpan(shift: ManagedShift): { start: string | null; end: string | null } {
  const timeTable = shift.time_table ?? [];
  if (timeTable.length > 0) {
    return { start: time12To24(formatWindowTime(timeTable[0].time_in)), end: time12To24(formatWindowTime(timeTable.at(-1)?.time_out)) };
  }
  const [displayStart, displayEnd] = (shift.time_display ?? "").split("-").map((part) => part.trim());
  return { start: time12To24(formatWindowTime(displayStart)), end: time12To24(formatWindowTime(displayEnd)) };
}

function findShiftPageMatch(shifts: ManagedShift[], schedule: ResolvedShiftSchedule): ManagedShift | undefined {
  const firstWindow = schedule.windows[0];
  const lastWindow = schedule.windows.at(-1);
  if (!firstWindow || !lastWindow) return undefined;
  const scheduleStart = time12To24(firstWindow.time_in);
  const scheduleEnd = time12To24(lastWindow.time_out);
  return shifts.find((shift) => {
    if (shift.status === "Disabled") return false;
    const { start, end } = shiftSpan(shift);
    return start === scheduleStart && end === scheduleEnd;
  });
}

function withShiftPageLabel(
  schedule: ResolvedShiftSchedule,
  shifts: ManagedShift[],
  keepLunchSplit: boolean
): ResolvedShiftSchedule {
  const matchedShift = findShiftPageMatch(shifts, schedule);
  if (!matchedShift) return schedule;
  const shiftPageSchedule = buildResolvedShift(matchedShift);
  const usesSingleWindow = shiftPageSchedule.windows.length <= 1;
  return {
    ...schedule,
    shiftCode: shiftPageSchedule.shiftCode,
    shiftTitle: shiftPageSchedule.shiftTitle,
    windows: keepLunchSplit && usesSingleWindow ? schedule.windows : shiftPageSchedule.windows,
    totalShiftHours: shiftPageSchedule.totalShiftHours,
  };
}

interface PunchRecord {
  date: string;
  clock_in?: string | null;
  clock_out?: string | null;
  status: string;
  late_minutes?: number | null;
  early_leave_minutes?: number | null;
  late_exempt?: boolean | null;
  hours_worked?: number | null;
}

function applyDailyOverride<T extends PunchRecord>(record: T, override: ResolvedDailySchedule): T {
  const minutes = (value?: string | null) => {
    if (!value) return null;
    const [hours, mins] = value.split(":").map(Number);
    return hours * 60 + mins;
  };
  const timing = attendanceTiming({
    start: minutes(override.startTime), end: minutes(override.endTime),
    clockIn: minutes(record.clock_in), clockOut: minutes(record.clock_out),
    lateGrace: override.lateGraceMinutes, earlyGrace: override.earlyLeaveGraceMinutes,
    lateCountMode: override.lateCountMode, lateExempt: Boolean(record.late_exempt),
    status: record.status, isOff: override.isOff,
  });
  let status = record.status;
  if (status === "late" && !timing.isLate) status = "ontime";
  if ((status === "ontime" || status === "present") && timing.isLate) status = "late";
  return { ...record, status, late_minutes: timing.lateMinutes, early_leave_minutes: timing.earlyMinutes };
}

function adjustedHours(record: PunchRecord, sched: ResolvedDailySchedule, lateMinutes: number, earlyMinutes: number) {
  let updatedHoursWorked = record.hours_worked;
  if (typeof updatedHoursWorked === "number" && updatedHoursWorked > 0) {
    if (sched.deductLateFromHours && lateMinutes > 0) {
      updatedHoursWorked = Math.max(0, Number((updatedHoursWorked - lateMinutes / 60).toFixed(2)));
    }
    if (sched.deductEarlyFromHours && earlyMinutes > 0) {
      updatedHoursWorked = Math.max(0, Number((updatedHoursWorked - earlyMinutes / 60).toFixed(2)));
    }
  }

  return updatedHoursWorked;
}

export function enrichAttendanceRecordWithDynamicSchedule<T extends PunchRecord>(
  record: T,
  employeeId: string,
  templates: ScheduleTemplate[] = [],
  shifts: ManagedShift[] = [],
  branch?: { work_start_time?: string | null; work_end_time?: string | null; late_grace_minutes?: number | null; early_leave_grace_minutes?: number | null } | null,
  override?: ResolvedDailySchedule,
): T {
  if (!record || !record.clock_in) return record;

  if (override) return applyDailyOverride(record, override);

  const sched = resolveEmployeeDailySchedule({
    employeeId,
    date: record.date,
    branch,
    shifts,
    templates,
  });

  if (sched.isOff || !sched.startTime) {
    return record;
  }

  const [sH, sM] = sched.startTime.split(":").map(Number);
  const [inH, inM] = record.clock_in.split(":").map(Number);
  const inMinutes = inH * 60 + inM;
  const startMinutes = sH * 60 + sM;
  const rawLate = Math.max(0, inMinutes - startMinutes);
  const lateGrace = sched.lateGraceMinutes ?? branch?.late_grace_minutes ?? 15;
  // An exempt employee keeps their own shift, so the window above is still the
  // real one, but lateness is never reported for them: the recompute below must
  // not re-flag a row the server already cleared.
  const exempt = record.late_exempt === true;
  const isLate = !exempt && rawLate > lateGrace;
  const countedLate = sched.lateCountMode === "after_grace" ? Math.max(0, rawLate - lateGrace) : rawLate;
  const lateMinutes = isLate ? countedLate : 0;

  let newStatus = record.status;
  if (record.status === "late" && !isLate) {
    newStatus = "ontime";
  } else if ((record.status === "ontime" || record.status === "present") && isLate) {
    newStatus = "late";
  }

  let earlyMinutes = record.early_leave_minutes || 0;
  if (record.clock_out && sched.endTime) {
    const [eH, eM] = sched.endTime.split(":").map(Number);
    const [outH, outM] = record.clock_out.split(":").map(Number);
    const outMinutes = outH * 60 + outM;
    const endMinutes = eH * 60 + eM;
    const rawEarly = Math.max(0, endMinutes - outMinutes);
    const earlyGrace = sched.earlyLeaveGraceMinutes ?? branch?.early_leave_grace_minutes ?? 0;
    const isEarly = rawEarly > earlyGrace;
    earlyMinutes = isEarly ? rawEarly : 0;
  }

  const updatedHoursWorked = adjustedHours(record, sched, lateMinutes, earlyMinutes);

  return {
    ...record,
    status: newStatus,
    late_minutes: lateMinutes,
    early_leave_minutes: earlyMinutes,
    ...(typeof updatedHoursWorked === "number" ? { hours_worked: updatedHoursWorked } : {}),
  };
}
