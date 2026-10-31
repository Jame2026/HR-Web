import { api } from "@/shared/lib/apiClient";
import type { AttendanceRecord, Employee } from "../types";
import type { ManagedShift } from "../components/shifts-manager/types";
import type { ScheduleTemplate } from "../components/schedule-templates/types";

export interface ResolvedShiftSchedule {
  shiftCode: string;
  shiftTitle: string;
  windows: Array<{ id?: string; time_in: string; time_out: string; total_work_hours?: number }>;
  totalShiftHours: number;
  lateGraceMinutes?: number;
  earlyLeaveGraceMinutes?: number;
  lateCountMode?: "from_start" | "after_grace";
  deductLateFromHours?: boolean;
  deductEarlyFromHours?: boolean;
}

export interface ResolvedDailySchedule {
  shiftCode: string;
  shiftTitle: string;
  startTime: string; // HH:MM in 24h e.g. "09:00"
  endTime: string;   // HH:MM in 24h e.g. "18:00"
  isOff: boolean;
  totalShiftHours: number;
  source: "assignment" | "template" | "employee_shift" | "branch" | "default";
  lateGraceMinutes?: number;
  earlyLeaveGraceMinutes?: number;
  lateCountMode?: "from_start" | "after_grace";
  deductLateFromHours?: boolean;
  deductEarlyFromHours?: boolean;
}

let memoryCachedTemplates: ScheduleTemplate[] = [];
let hasFetchedTemplates = false;
let pendingTemplatesPromise: Promise<ScheduleTemplate[]> | null = null;

let memoryCachedShifts: ManagedShift[] = [];
let hasFetchedShifts = false;
let pendingShiftsPromise: Promise<ManagedShift[]> | null = null;

export function invalidateScheduleUtilsCache() {
  hasFetchedTemplates = false;
  hasFetchedShifts = false;
  memoryCachedTemplates = [];
  memoryCachedShifts = [];
  pendingTemplatesPromise = null;
  pendingShiftsPromise = null;
}

export function setMemoryCachedScheduleTemplates(templates: ScheduleTemplate[]) {
  if (Array.isArray(templates)) {
    memoryCachedTemplates = templates;
    hasFetchedTemplates = true;
  }
}

export function getCachedScheduleTemplates(): ScheduleTemplate[] {
  if (hasFetchedTemplates || memoryCachedTemplates.length > 0) return memoryCachedTemplates;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("hrm_ops_schedule_templates_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCachedTemplates = parsed;
          hasFetchedTemplates = true;
          return parsed;
        }
      }
    } catch {
      // ignore
    }
  }
  return [];
}

export async function getOrFetchScheduleTemplates(): Promise<ScheduleTemplate[]> {
  const cached = getCachedScheduleTemplates();
  if (hasFetchedTemplates || cached.length > 0) return memoryCachedTemplates;
  if (pendingTemplatesPromise) return pendingTemplatesPromise;

  pendingTemplatesPromise = (async () => {
    try {
      // 1. Try system_settings key "schedule_templates"
      const sysData = await api.get<{ value: string | null }>("/attendance/settings/schedule_templates").catch(() => null);

      if (sysData?.value) {
        try {
          const parsed = typeof sysData.value === "string" ? JSON.parse(sysData.value) : sysData.value;
          if (Array.isArray(parsed) && parsed.length > 0) {
            setMemoryCachedScheduleTemplates(parsed);
            try {
              localStorage.setItem("hrm_ops_schedule_templates_v1", JSON.stringify(parsed));
            } catch {
              // ignore localStorage write errors
            }
            hasFetchedTemplates = true;
            return parsed;
          }
        } catch {
          // ignore JSON parse errors
        }
      }

      // 2. Fallback to schedule_templates table
      const dbRows = await api.get<any[]>("/attendance/schedule-templates").catch(() => [] as any[]);

      if (dbRows && dbRows.length > 0) {
        const loaded: ScheduleTemplate[] = dbRows.map((row: any) => {
          const assignedIds = (row.schedule_template_assignments || []).map((a: any) => a.employee_id);
          return {
            id: row.id,
            title: row.title,
            site_id: row.site_id,
            site_name: row.site_name || "All",
            days: row.days || {
              mon: row.monday || "OFF",
              tue: row.tuesday || "OFF",
              wed: row.wednesday || "OFF",
              thu: row.thursday || "OFF",
              fri: row.friday || "OFF",
              sat: row.saturday || "OFF",
              sun: row.sunday || "OFF",
            },
            total_employee: assignedIds.length,
            assigned_employee_ids: assignedIds,
            remark: row.remark || "",
            status: (row.status === "Disabled" ? "Disabled" : "Active") as "Active" | "Disabled",
            created_at: row.created_at,
          };
        });
        setMemoryCachedScheduleTemplates(loaded);
        try {
          localStorage.setItem("hrm_ops_schedule_templates_v1", JSON.stringify(loaded));
        } catch {
          // ignore localStorage write errors
        }
        hasFetchedTemplates = true;
        return loaded;
      }
      hasFetchedTemplates = true;
      return [];
    } catch (err) {
      console.warn("Failed to fetch schedule templates:", err);
      return [];
    } finally {
      pendingTemplatesPromise = null;
    }
  })();

  return pendingTemplatesPromise;
}

export async function getOrFetchShifts(): Promise<ManagedShift[]> {
  if (hasFetchedShifts || memoryCachedShifts.length > 0) return memoryCachedShifts;
  if (pendingShiftsPromise) return pendingShiftsPromise;

  pendingShiftsPromise = (async () => {
    try {
      const data = await api.get<ManagedShift[]>("/reference/shifts");
      memoryCachedShifts = data || [];
      hasFetchedShifts = true;
      return memoryCachedShifts;
    } catch (err) {
      console.warn("Failed to fetch shifts:", err);
      return [];
    } finally {
      pendingShiftsPromise = null;
    }
  })();

  return pendingShiftsPromise;
}

export function time12To24(timeStr?: string | null): string | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) {
    if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
    return null;
  }
  let h = parseInt(match[1], 10);
  const m = match[2];
  const ampm = match[3]?.toUpperCase();
  if (ampm === "PM" && h < 12) h += 12;
  if (ampm === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${m}`;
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
  r: AttendanceRecord | any,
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
    lateGraceMinutes: shift.late_grace_minutes ?? extra.late_grace_minutes ?? 15,
    earlyLeaveGraceMinutes: shift.early_leave_grace_minutes ?? extra.early_leave_grace_minutes ?? 0,
    lateCountMode: shift.late_count_mode ?? extra.late_count_mode ?? "from_start",
    deductLateFromHours: shift.deduct_late_from_hours ?? extra.deduct_late_from_hours ?? false,
    deductEarlyFromHours: shift.deduct_early_from_hours ?? extra.deduct_early_from_hours ?? false,
  };
}

export function resolveEmployeeDailySchedule({
  employeeId,
  date,
  branch,
  assignedShift,
  employeeShiftId,
  shifts = [],
  templates = [],
}: {
  employeeId?: string;
  date: string;
  branch?: { work_start_time?: string | null; work_end_time?: string | null; late_grace_minutes?: number | null; early_leave_grace_minutes?: number | null } | null;
  assignedShift?: { start_time: string; end_time: string; name?: string; late_grace_minutes?: number; early_leave_grace_minutes?: number } | null;
  employeeShiftId?: string | null;
  shifts?: ManagedShift[];
  templates?: ScheduleTemplate[];
}): ResolvedDailySchedule {
  // 1. One-off assigned shift
  if (assignedShift?.start_time && assignedShift?.end_time) {
    const sTime = time12To24(assignedShift.start_time) || assignedShift.start_time.slice(0, 5);
    const eTime = time12To24(assignedShift.end_time) || assignedShift.end_time.slice(0, 5);
    return {
      shiftCode: assignedShift.name || "ASSIGNED",
      shiftTitle: assignedShift.name || `${sTime} – ${eTime}`,
      startTime: sTime,
      endTime: eTime,
      isOff: false,
      totalShiftHours: 8.0,
      source: "assignment",
      lateGraceMinutes: (assignedShift as any)?.late_grace_minutes ?? 15,
      earlyLeaveGraceMinutes: (assignedShift as any)?.early_leave_grace_minutes ?? 15,
    };
  }

  // 2. Schedule Templates
  const allTemplates = (templates && templates.length > 0) ? templates : getCachedScheduleTemplates();
  if (employeeId && allTemplates.length > 0) {
    const assignedTemplate = allTemplates.find(
      (t) => t.status !== "Disabled" && t.assigned_employee_ids?.includes(employeeId)
    );

    if (assignedTemplate && assignedTemplate.days) {
      const recDate = new Date(`${(date || "").slice(0, 10)}T00:00:00`);
      const dayIndex = recDate.getDay();
      const dayKeys: Array<keyof ScheduleTemplate["days"]> = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
      const dayKey = dayKeys[dayIndex];
      const shiftVal = assignedTemplate.days[dayKey]?.trim();

      if (shiftVal) {
        if (shiftVal.toUpperCase() === "OFF") {
          return {
            shiftCode: "OFF",
            shiftTitle: "OFF (Rest Day)",
            startTime: "",
            endTime: "",
            isOff: true,
            totalShiftHours: 0,
            source: "template",
            lateGraceMinutes: 0,
            earlyLeaveGraceMinutes: 0,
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
              // ignore parse errors
            }
          }
          return extraCode && extraCode.toLowerCase() === shiftVal.toLowerCase();
        });

        if (matchedTmplShift) {
          const built = buildResolvedShift(matchedTmplShift);
          const firstWin = built.windows[0];
          const lastWin = built.windows[built.windows.length - 1];
          const sTime = time12To24(firstWin?.time_in) || "08:00";
          const eTime = time12To24(lastWin?.time_out) || "17:00";
          return {
            shiftCode: built.shiftCode || shiftVal,
            shiftTitle: built.shiftTitle,
            startTime: sTime,
            endTime: eTime,
            isOff: false,
            totalShiftHours: built.totalShiftHours,
            source: "template",
            lateGraceMinutes: built.lateGraceMinutes,
            earlyLeaveGraceMinutes: built.earlyLeaveGraceMinutes,
            lateCountMode: built.lateCountMode,
            deductLateFromHours: built.deductLateFromHours,
            deductEarlyFromHours: built.deductEarlyFromHours,
          };
        }

        const parsedCode = parseShiftCodeToSchedule(shiftVal);
        if (parsedCode) {
          const firstWin = parsedCode.windows[0];
          const lastWin = parsedCode.windows[parsedCode.windows.length - 1];
          const sTime = time12To24(firstWin?.time_in) || "08:00";
          const eTime = time12To24(lastWin?.time_out) || "17:00";
          return {
            shiftCode: parsedCode.shiftCode || shiftVal,
            shiftTitle: parsedCode.shiftTitle,
            startTime: sTime,
            endTime: eTime,
            isOff: false,
            totalShiftHours: parsedCode.totalShiftHours,
            source: "template",
            lateGraceMinutes: 15,
            earlyLeaveGraceMinutes: 0,
            lateCountMode: "from_start",
          };
        }

        return {
          shiftCode: shiftVal,
          shiftTitle: shiftVal,
          startTime: "08:00",
          endTime: "17:00",
          isOff: false,
          totalShiftHours: 8.0,
          source: "template",
          lateGraceMinutes: 15,
          earlyLeaveGraceMinutes: 0,
          lateCountMode: "from_start",
        };
      }
    }
  }

  // 3. Employee direct shift_id
  if (employeeShiftId && shifts.length > 0) {
    const matched = shifts.find((s) => s.id === employeeShiftId);
    if (matched) {
      const built = buildResolvedShift(matched);
      const firstWin = built.windows[0];
      const lastWin = built.windows[built.windows.length - 1];
      const sTime = time12To24(firstWin?.time_in) || "08:00";
      const eTime = time12To24(lastWin?.time_out) || "17:00";
      return {
        shiftCode: built.shiftCode || "",
        shiftTitle: built.shiftTitle,
        startTime: sTime,
        endTime: eTime,
        isOff: false,
        totalShiftHours: built.totalShiftHours,
        source: "employee_shift",
        lateGraceMinutes: built.lateGraceMinutes,
        earlyLeaveGraceMinutes: built.earlyLeaveGraceMinutes,
        lateCountMode: built.lateCountMode,
        deductLateFromHours: built.deductLateFromHours,
        deductEarlyFromHours: built.deductEarlyFromHours,
      };
    }
  }

  // 4. Branch / Location schedule
  const recDate = new Date(`${(date || "").slice(0, 10)}T00:00:00`);
  const isSunday = recDate.getDay() === 0;
  const isSaturday = recDate.getDay() === 6;

  if (isSunday) {
    return {
      shiftCode: "OFF",
      shiftTitle: "OFF (Rest Day)",
      startTime: "",
      endTime: "",
      isOff: true,
      totalShiftHours: 0,
      source: "default",
      lateGraceMinutes: 0,
      earlyLeaveGraceMinutes: 0,
    };
  }

  if (isSaturday) {
    return {
      shiftCode: "0812",
      shiftTitle: "08:00 AM - 12:00 PM",
      startTime: "08:00",
      endTime: "12:00",
      isOff: false,
      totalShiftHours: 4.0,
      source: "default",
      lateGraceMinutes: branch?.late_grace_minutes ?? 15,
      earlyLeaveGraceMinutes: branch?.early_leave_grace_minutes ?? 0,
    };
  }

  if (branch?.work_start_time && branch?.work_end_time) {
    const sTime = branch.work_start_time.slice(0, 5);
    const eTime = branch.work_end_time.slice(0, 5);
    return {
      shiftCode: "BRANCH",
      shiftTitle: `${sTime} – ${eTime}`,
      startTime: sTime,
      endTime: eTime,
      isOff: false,
      totalShiftHours: 8.0,
      source: "branch",
      lateGraceMinutes: branch?.late_grace_minutes ?? 15,
      earlyLeaveGraceMinutes: branch?.early_leave_grace_minutes ?? 0,
    };
  }

  // 5. General default
  return {
    shiftCode: "DEFAULT",
    shiftTitle: "08:00 AM - 05:00 PM",
    startTime: "08:00",
    endTime: "17:00",
    isOff: false,
    totalShiftHours: 8.0,
    source: "default",
    lateGraceMinutes: 15,
    earlyLeaveGraceMinutes: 0,
  };
}

export function enrichAttendanceRecordWithDynamicSchedule<T extends {
  date: string;
  clock_in?: string | null;
  clock_out?: string | null;
  status: string;
  late_minutes?: number | null;
  early_leave_minutes?: number | null;
  hours_worked?: number | null;
}>(
  record: T,
  employeeId: string,
  templates: ScheduleTemplate[] = [],
  shifts: ManagedShift[] = [],
  branch?: { work_start_time?: string | null; work_end_time?: string | null; late_grace_minutes?: number | null; early_leave_grace_minutes?: number | null } | null
): T {
  if (!record || !record.clock_in) return record;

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
  const isLate = rawLate > lateGrace;
  const lateMinutes = isLate
    ? (sched.lateCountMode === "after_grace" ? Math.max(0, rawLate - lateGrace) : rawLate)
    : 0;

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

  let updatedHoursWorked = record.hours_worked;
  if (typeof updatedHoursWorked === "number" && updatedHoursWorked > 0) {
    if (sched.deductLateFromHours && lateMinutes > 0) {
      updatedHoursWorked = Math.max(0, Number((updatedHoursWorked - lateMinutes / 60).toFixed(2)));
    }
    if (sched.deductEarlyFromHours && earlyMinutes > 0) {
      updatedHoursWorked = Math.max(0, Number((updatedHoursWorked - earlyMinutes / 60).toFixed(2)));
    }
  }

  return {
    ...record,
    status: newStatus,
    late_minutes: lateMinutes,
    early_leave_minutes: earlyMinutes,
    ...(typeof updatedHoursWorked === "number" ? { hours_worked: updatedHoursWorked } : {}),
  };
}
