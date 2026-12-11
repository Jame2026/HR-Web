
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
