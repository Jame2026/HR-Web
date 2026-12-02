import type { ManagedShift } from "@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types";
import type { ResolvedShiftSchedule } from "./scheduleTypes";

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

export function buildResolvedShift(shift: ManagedShift): ResolvedShiftSchedule {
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
