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
