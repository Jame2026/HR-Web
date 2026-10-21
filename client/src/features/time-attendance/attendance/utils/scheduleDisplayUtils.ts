import type { AttendanceRecord, Employee } from "../types";
import type { ManagedShift } from "../components/shifts-manager/types";
import type { ScheduleTemplate } from "../components/schedule-templates/types";

export interface ResolvedShiftSchedule {
  shiftCode: string;
  shiftTitle: string;
  windows: Array<{ id?: string; time_in: string; time_out: string; total_work_hours?: number }>;
  totalShiftHours: number;
}

let memoryCachedTemplates: ScheduleTemplate[] = [];

export function setMemoryCachedScheduleTemplates(templates: ScheduleTemplate[]) {
  if (Array.isArray(templates) && templates.length > 0) {
    memoryCachedTemplates = templates;
  }
}

export function getCachedScheduleTemplates(): ScheduleTemplate[] {
  if (memoryCachedTemplates.length > 0) return memoryCachedTemplates;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("hrm_ops_schedule_templates_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCachedTemplates = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore
    }
  }
  return [];
}

export function formatWindowTime(t?: string | null): string {
  if (!t) return "";
  const trimmed = t.trim();
  if (/am|pm/i.test(trimmed)) return trimmed;
  const parts = trimmed.split(":");
  if (parts.length >= 2) {
    const h = parseInt(parts[0], 10);
    const m = parts[1].slice(0, 2);
    if (!isNaN(h)) {
      const ampm = h >= 12 ? "PM" : "AM";
      const displayH = h % 12 === 0 ? 12 : h % 12;
      return `${String(displayH).padStart(2, "0")}:${m} ${ampm}`;
    }
  }
  return trimmed;
}

export function parseShiftCodeToSchedule(code: string): ResolvedShiftSchedule | null {
  if (!code) return null;
  const upper = code.trim().toUpperCase();
  if (upper === "OFF") {
    return {
      shiftCode: "OFF",
      shiftTitle: "OFF (Rest Day)",
      windows: [],
      totalShiftHours: 0,
    };
  }

  if (/^\d{4}$/.test(upper)) {
    const sH = parseInt(upper.slice(0, 2), 10);
    let eH = parseInt(upper.slice(2, 4), 10);
    if (eH <= 12 && eH < sH) {
      eH += 12;
    }
    const startStr = `${String(sH % 12 === 0 ? 12 : sH % 12).padStart(2, "0")}:00 ${sH >= 12 ? "PM" : "AM"}`;
    const endStr = `${String(eH % 12 === 0 ? 12 : eH % 12).padStart(2, "0")}:00 ${eH >= 12 ? "PM" : "AM"}`;
    const span = eH - sH;
    const breakHours = span > 5 ? 1 : 0;
    const workHours = Math.max(0, span - breakHours);

    return {
      shiftCode: upper,
      shiftTitle: `${upper} - ${startStr} - ${endStr}`,
      windows: [{ id: "1", time_in: startStr, time_out: endStr, total_work_hours: workHours }],
      totalShiftHours: workHours,
    };
  }

  return null;
}

export function resolveRecordSchedule(
  r: AttendanceRecord,
  emp: Employee | undefined,
  shifts: ManagedShift[] = [],
  scheduleTemplates: ScheduleTemplate[] = []
): ResolvedShiftSchedule {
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

  // 2. Employee assigned Schedule Template
  const empId = emp?.id || r.employee_id;
  if (empId) {
    const templates = (scheduleTemplates && scheduleTemplates.length > 0)
      ? scheduleTemplates
      : getCachedScheduleTemplates();

    const assignedTemplate = templates.find(
      (t) => t.status !== "Disabled" && t.assigned_employee_ids?.includes(empId)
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
    }
  }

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
    return {
      shiftCode: "0812",
      shiftTitle: "08:00 AM - 12:00 PM",
      windows: [{ id: "1", time_in: "08:00 AM", time_out: "12:00 PM", total_work_hours: 4.0 }],
      totalShiftHours: 4.0,
    };
  }

  return {
    shiftCode: "",
    shiftTitle: "08:00 AM - 05:00 PM",
    windows: [
      { id: "1", time_in: "08:00 AM", time_out: "12:00 PM", total_work_hours: 4.0 },
      { id: "2", time_in: "01:00 PM", time_out: "05:00 PM", total_work_hours: 4.0 },
    ],
    totalShiftHours: 8.0,
  };
}

function buildResolvedShift(shift: ManagedShift): ResolvedShiftSchedule {
  let extra: any = {};
  if ((shift as any).notes) {
    try {
      extra = typeof (shift as any).notes === "object" ? (shift as any).notes : JSON.parse((shift as any).notes);
    } catch {
      // ignore
    }
  }

  const rawCode = (shift.code || extra.code || "").trim();
  const rawWindows = shift.time_table && shift.time_table.length > 0
    ? shift.time_table
    : (extra.time_table && extra.time_table.length > 0
      ? extra.time_table
      : null);

  const cleanName = shift.name?.replace(/^\(.*?\)\s*/, "").trim() || "Shift";
  const shiftTitle = rawCode && !cleanName.startsWith(rawCode)
    ? `${rawCode} - ${cleanName}`
    : cleanName;

  let windows: Array<{ id?: string; time_in: string; time_out: string; total_work_hours?: number }> = [];

  if (rawWindows && rawWindows.length > 0) {
    windows = rawWindows.map((w: any, idx: number) => ({
      id: w.id || String(idx + 1),
      time_in: formatWindowTime(w.time_in),
      time_out: formatWindowTime(w.time_out),
      total_work_hours: w.total_work_hours,
    }));
  } else if (shift.time_display && shift.time_display.includes("-")) {
    const [tIn, tOut] = shift.time_display.split("-").map((s) => s.trim());
    windows = [{
      id: "1",
      time_in: formatWindowTime(tIn),
      time_out: formatWindowTime(tOut),
      total_work_hours: shift.total_work_hours || 8.0,
    }];
  } else {
    windows = [{
      id: "1",
      time_in: "08:00 AM",
      time_out: "05:00 PM",
      total_work_hours: shift.total_work_hours || 8.0,
    }];
  }

  return {
    shiftCode: rawCode,
    shiftTitle,
    windows,
    totalShiftHours: shift.total_work_hours || extra.total_work_hours || 8.0,
  };
}
