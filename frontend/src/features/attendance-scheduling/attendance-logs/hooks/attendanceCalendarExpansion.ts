import { toYMD } from "@/lib/date";
import type { AttendanceRecord, Employee } from "../types";
import type { DateBounds } from "./attendanceDateRangeUtils";
import { getCachedScheduleTemplates } from "../utils/scheduleCache";
import type { Holiday } from "@/features/leave-holidays";
import { leaveKey, type LeaveDayEntry } from "../services/attendanceLeaveService";
import { leaveOverridesDay } from "../services/attendanceLeaveIndex";

export function expandRecordsToCalendarDays(
  matchedRecords: AttendanceRecord[],
  matchedEmployees: Employee[],
  dateBounds: DateBounds | null,
  todayYMD: string,
  sortOrder: "asc" | "desc" = "asc",
  holidays: Holiday[] = [],
  leaveDays: LeaveDayEntry[] = []
): AttendanceRecord[] {
  if (!dateBounds || !dateBounds.start || !dateBounds.end) {
    return matchedRecords;
  }

  const dates: string[] = [];
  const cur = new Date(`${dateBounds.start}T00:00:00`);
  const end = new Date(`${dateBounds.end}T00:00:00`);

  const diffDays = Math.round((end.getTime() - cur.getTime()) / (1000 * 3600 * 24)) + 1;
  // Keep one bounded year of generated rows manageable when users choose a
  // custom range; all-history mode remains record-only.
  if (diffDays <= 0 || diffDays > 366) {
    return matchedRecords;
  }

  while (cur <= end) {
    dates.push(toYMD(cur));
    cur.setDate(cur.getDate() + 1);
  }

  const existingMap = new Map<string, AttendanceRecord>();
  matchedRecords.forEach((r) => {
    const dStr = (r.date || "").slice(0, 10);
    existingMap.set(`${r.employee_id}_${dStr}`, r);
  });

  // Leave lives on days that may have no attendance row at all, which is exactly
  // the case this function generates rows for. Without it the day becomes "absent".
  const leaveMap = new Map(leaveDays.map((day) => [leaveKey(day.employeeId, day.date), day]));

  const templates = getCachedScheduleTemplates();
  const holidayDates = new Set(holidays.map((holiday) => holiday.date.slice(0, 10)));
  const templateByEmp = new Map<string, any>();
  matchedEmployees.forEach((emp) => {
    const t = templates.find((tmpl) => tmpl.status !== "Disabled" && tmpl.assigned_employee_ids?.includes(emp.id));
    if (t) templateByEmp.set(emp.id, t);
  });

  const dayKeys: Array<"sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat"> = [
    "sun", "mon", "tue", "wed", "thu", "fri", "sat"
  ];

  const result: AttendanceRecord[] = [];
  let tempIdCounter = -1;

  matchedEmployees.forEach((emp) => {
    const tmpl = templateByEmp.get(emp.id);

    dates.forEach((dateStr) => {
      if (emp.join_date && dateStr < emp.join_date.slice(0, 10)) return;
      const key = `${emp.id}_${dateStr}`;
      const existing = existingMap.get(key);
      if (existing) {
        // A real punch on a leave day keeps its punches; the leave is added so the
        // row can be highlighted and flagged as "clocked in during leave".
        const leaveDay = leaveMap.get(key);
        result.push(leaveDay ? { ...existing, leave: toRecordLeave(leaveDay) } : existing);
      } else {
        const d = new Date(`${dateStr}T00:00:00`);
        const dayOfWeek = d.getDay();
        const dayKey = dayKeys[dayOfWeek];
        const shiftVal = tmpl?.days?.[dayKey];

        let isOffDay = false;
        if (shiftVal) {
          isOffDay = shiftVal.toUpperCase() === "OFF";
        } else {
          isOffDay = dayOfWeek === 0 || dayOfWeek === 6;
        }

        const isHoliday = holidayDates.has(dateStr);
        const leaveDay = leaveMap.get(key);
        let status: AttendanceRecord["status"] = isHoliday || isOffDay ? "holiday" : "absent";
        if (dateStr > todayYMD && !isOffDay && !isHoliday) status = "scheduled";
        // Status priority: holiday > approved leave > pending leave > present/absent.
        // A rest day or public holiday never becomes a leave day.
        if (leaveOverridesDay({
          hasLeave: Boolean(leaveDay),
          isHoliday,
          isOffDay,
          isFuture: dateStr > todayYMD,
        })) status = "leave";

        result.push({
          id: tempIdCounter--,
          employee_id: emp.id,
          date: dateStr,
          clock_in: null,
          clock_out: null,
          break_in: null,
          break_out: null,
          status,
          late_minutes: 0,
          early_leave_minutes: 0,
          hours_worked: 0,
          overtime_minutes: 0,
          work_location_id: emp.default_work_location_id || null,
          employees: emp,
          work_location: (emp as any).work_locations || (emp.site ? { id: emp.default_work_location_id || "", name: emp.site } : null),
          ...(leaveDay ? { leave: toRecordLeave(leaveDay) } : {}),
        } as unknown as AttendanceRecord);
      }
    });
  });

  return result.sort((a, b) => {
    const nameA = a.employees?.display_name || a.employees?.full_name || `${a.employees?.last_name || ""} ${a.employees?.first_name || ""}`;
    const nameB = b.employees?.display_name || b.employees?.full_name || `${b.employees?.last_name || ""} ${b.employees?.first_name || ""}`;
    const nameComp = nameA.localeCompare(nameB);
    if (nameComp !== 0 && matchedEmployees.length > 1) {
      return nameComp;
    }
    const dateComp = a.date.localeCompare(b.date);
    return sortOrder === "desc" ? -dateComp : dateComp;
  });
}

/** Strips the employee/date keys the index needs but a record does not. */
function toRecordLeave(day: LeaveDayEntry) {
  return {
    id: day.id, typeCode: day.typeCode, typeName: day.typeName,
    reason: day.reason ?? null,
    color: day.color, status: day.status, portion: day.portion,
  };
}
