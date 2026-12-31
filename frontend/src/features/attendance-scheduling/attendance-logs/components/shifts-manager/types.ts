export interface ShiftToleranceRule {
  id: string;
  name: string;
  from_min: number;
  to_min: number;
}

export interface ShiftTimeTableRow {
  id: string;
  time_in: string;
  time_out: string;
  break_minutes: number;
  total_work_hours: number;
}

export interface ManagedShift {
  id: string;
  code: string;
  name: string;
  time_display: string;
  /** Stored start and end; used when an older shift has no time table. */
  start_time?: string;
  end_time?: string;
  /** Equal times mean no break; null means the site or company break. */
  break_start?: string | null;
  break_end?: string | null;
  color: string;
  total_work_hours: number;
  is_overnight?: boolean;
  must_mark_check_in?: boolean;
  must_mark_check_out?: boolean;
  time_table?: ShiftTimeTableRow[];
  come_earliest?: ShiftToleranceRule[];
  come_lates?: ShiftToleranceRule[];
  leave_earliest?: ShiftToleranceRule[];
  leave_lates?: ShiftToleranceRule[];
  late_grace_minutes?: number;
  early_leave_grace_minutes?: number;
  late_count_mode?: "from_start" | "after_grace";
  deduct_late_from_hours?: boolean;
  deduct_early_from_hours?: boolean;
  remark?: string;
  status?: "Active" | "Disabled";
}

export const INITIAL_MANAGED_SHIFTS: ManagedShift[] = [];
