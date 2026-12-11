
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

/**
 * Clears a lateness verdict for an employee exempt from late enforcement.
 *
 * The employee keeps their own shift and template schedule; only the verdict is
 * cleared, so the day is recorded on time and no reason is demanded. The stored
 * clock_in is untouched and still holds the real check-in time.
 */
export function exemptLateness<T extends Lateness>(late: T, exempt: boolean): T {
  if (!exempt) return late;
  return { ...late, required: false, isLate: false, lateMinutes: 0, reason: null };
}

/** The lateness shape used by the Working Outside path (web-attendance-rules.clockInLateness). */
export interface LatenessStatus {
  status: string;
  lateMinutes: number;
}

/**
 * The `exemptLateness` rule for the Working Outside check-in, which reports a
 * status string rather than a verdict. Same guarantee: the schedule is untouched,
 * the day is recorded on time, and the stored clock_in keeps the real time.
 */
export function exemptLatenessStatus<T extends LatenessStatus>(late: T, exempt: boolean): T {
  if (!exempt) return late;
  return { ...late, status: 'ontime', lateMinutes: 0 };
}
