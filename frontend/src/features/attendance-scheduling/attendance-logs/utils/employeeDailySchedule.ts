import type { ManagedShift } from "@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
import { resolveTemplateForEmployeeDate } from "@/features/attendance-scheduling/schedule-templates/assignmentOwnership";
import { getCachedScheduleTemplates } from "./scheduleCache";
import { buildResolvedShift, parseShiftCodeToSchedule, time12To24 } from "./shiftScheduleUtils";
import type { ResolvedDailySchedule } from "./scheduleTypes";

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
    const assignedTemplate = resolveTemplateForEmployeeDate(
      allTemplates,
      employeeId,
      (date || "").slice(0, 10),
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
