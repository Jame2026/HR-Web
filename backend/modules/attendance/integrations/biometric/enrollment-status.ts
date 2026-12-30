/** One employee on one terminal. A status only moves forward on a real answer from the machine. */
export type EnrollmentStatus = 'no_pin' | 'not_added' | 'waiting' | 'on_device' | 'ready' | 'removing' | 'failed';

export interface EnrollmentLink {
  state: string;
  updated_at: Date;
}

/** `provedAt` is the latest finger or face clock-in by this employee's PIN on this device. */
export function enrollmentStatus(hasPin: boolean, link: EnrollmentLink | undefined, provedAt: Date | undefined): EnrollmentStatus {
  if (link?.state === 'adding') return 'waiting';
  if (link?.state === 'removing') return 'removing';
  if (link?.state === 'failed') return 'failed';
  // A clock-in from before a removal no longer says anything about the machine.
  const proved = provedAt !== undefined && (link?.state !== 'removed' || provedAt > link.updated_at);
  if (proved) return 'ready';
  if (link?.state === 'added') return 'on_device';
  return hasPin ? 'not_added' : 'no_pin';
}
