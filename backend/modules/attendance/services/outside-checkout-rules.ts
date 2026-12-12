/**
 * Pure rules for finishing the workday from outside the office.
 *
 * An employee who never punched in can still end the day away from the office
 * (for example: no morning check-in, then a client visit). That case is allowed
 * only through the outside checkout, so the office path keeps its clock-in guard.
 */
export interface OutsideCheckoutGate {
  hasClockOut: boolean;
  hasActiveOutsideSession: boolean;
  taskBlocked: boolean;
}

/** Why the outside checkout is unavailable, or null when it is allowed. */
export function outsideCheckoutBlockedReason(state: OutsideCheckoutGate): string | null {
  if (state.hasClockOut) return 'You have already checked out today.';
  if (state.hasActiveOutsideSession) return 'End your active outside session before finishing the workday.';
  if (state.taskBlocked) return 'You have Working Outside today. Check out of it before finishing the workday.';
  return null;
}

/**
 * Whether the outside checkout may proceed. It does not require a clock-in: a day
 * with no punch can still be closed from outside, and the stored row then records
 * the checkout as that day's work instead of reading as a missing punch.
 */
export function canCheckOutOutside(state: OutsideCheckoutGate): boolean {
  return outsideCheckoutBlockedReason(state) === null;
}

/**
 * Early-leave minutes for the row being closed. Without a clock-in there is no
 * arrival to measure from, so the day cannot be marked as leaving early.
 */
export function earlyLeaveForCheckout(
  hasClockIn: boolean,
  early: { earlyMinutes: number; isEarly: boolean }
): { earlyMinutes: number; isEarly: boolean } {
  return hasClockIn ? { earlyMinutes: early.earlyMinutes, isEarly: early.isEarly } : { earlyMinutes: 0, isEarly: false };
}
