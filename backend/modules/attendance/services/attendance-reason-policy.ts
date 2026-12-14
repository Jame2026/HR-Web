
export interface ReasonPolicy {
  lateReason: boolean;
  earlyReason: boolean;
}

export const DEFAULT_REASON_POLICY: ReasonPolicy = { lateReason: true, earlyReason: true };

export interface ReasonPolicyRole {
  attendance_late_reason?: boolean | null;
  attendance_early_reason?: boolean | null;
}

export function reasonPolicyFor(role: ReasonPolicyRole | null | undefined): ReasonPolicy {
  return {
    lateReason: role?.attendance_late_reason ?? true,
    earlyReason: role?.attendance_early_reason ?? true,
  };
}

export function lateReasonRequired(policy: ReasonPolicy, lateness: { required: boolean }): boolean {
  return lateness.required && policy.lateReason;
}

export function earlyReasonRequired(policy: ReasonPolicy, early: { required: boolean }): boolean {
  return early.required && policy.earlyReason;
}

/** A lateness verdict, as shift-window reports it. */
export interface Lateness {
  required: boolean;
  isLate: boolean;
  lateMinutes: number;
  reason: 'LATE_REASON_REQUIRED' | null;
}

export function exemptLateness<T extends Lateness>(late: T, exempt: boolean): T {
  if (!exempt) return late;
  return { ...late, required: false, isLate: false, lateMinutes: 0, reason: null };
}

/** The lateness shape used by the Working Outside path (web-attendance-rules.clockInLateness). */
export interface LatenessStatus {
  status: string;
  lateMinutes: number;
}

export function exemptLatenessStatus<T extends LatenessStatus>(late: T, exempt: boolean): T {
  if (!exempt) return late;
  return { ...late, status: 'ontime', lateMinutes: 0 };
}

/** A stored attendance row, as the read paths project it to clients. */
export interface StoredAttendanceRow {
  status?: string | null;
  late_minutes?: number | null;
}

export function exemptStoredRow<T extends StoredAttendanceRow>(row: T, exempt: boolean): T & { late_exempt: boolean } {
  if (!exempt) return { ...row, late_exempt: false };
  return {
    ...row,
    late_exempt: true,
    status: row.status === 'late' ? 'ontime' : row.status,
    late_minutes: 0,
  };
}
