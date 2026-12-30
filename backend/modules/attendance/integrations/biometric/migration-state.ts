/**
 * Status rules for a migration run and its items. Pure functions.
 * The encrypted payload is purged on every final state (the database enforces this for items too).
 */
export const MIGRATION_STATUSES = ['collecting', 'sending', 'completed', 'partial', 'failed', 'cancelled', 'expired'] as const;
export type MigrationStatus = (typeof MIGRATION_STATUSES)[number];

/** Not final: a device with a run in one of these cannot start another in the same role. */
export const ACTIVE_STATUSES: MigrationStatus[] = ['collecting', 'sending'];
export const isFinalStatus = (status: MigrationStatus) => !ACTIVE_STATUSES.includes(status);

const NEXT: Record<MigrationStatus, MigrationStatus[]> = {
  collecting: ['sending', 'partial', 'failed', 'cancelled', 'expired'],
  sending: ['completed', 'partial', 'failed', 'cancelled', 'expired'],
  completed: [], partial: [], failed: [], cancelled: [], expired: [],
};

export const canTransition = (from: MigrationStatus, to: MigrationStatus) => NEXT[from].includes(to);

function assertTransition(from: MigrationStatus, to: MigrationStatus) {
  if (!canTransition(from, to)) throw new Error(`A migration cannot go from ${from} to ${to}`);
}

/** Database fields for moving an item; a final state drops the payload. */
export function itemTransition(from: MigrationStatus, to: MigrationStatus, error: string | null = null, now = new Date()) {
  assertTransition(from, to);
  return { status: to, error, updated_at: now, ...(isFinalStatus(to) ? { payload: null } : {}) };
}

/** Database fields for moving a run. Closing a run early must also move its active items. */
export function runTransition(from: MigrationStatus, to: MigrationStatus, now = new Date()) {
  assertTransition(from, to);
  return { status: to, updated_at: now, ...(isFinalStatus(to) ? { completed_at: now } : {}) };
}

/** The status a run's items add up to. */
export function runStatusFromItems(items: MigrationStatus[]): MigrationStatus {
  if (items.includes('collecting')) return 'collecting';
  if (items.includes('sending')) return 'sending';
  const all = (status: MigrationStatus) => items.length > 0 && items.every((item) => item === status);
  if (all('completed')) return 'completed';
  if (all('cancelled')) return 'cancelled';
  if (all('expired')) return 'expired';
  return items.includes('completed') || items.includes('partial') ? 'partial' : 'failed';
}

export const isRunExpired = (run: { status: MigrationStatus; expires_at: Date }, now = new Date()) =>
  !isFinalStatus(run.status) && run.expires_at.getTime() <= now.getTime();
