/** Every path that writes a check-in or check-out time stamps where it came from. */
export type PunchSource = 'self' | 'manual' | 'device' | 'time_request' | 'auto';
export const PUNCH_SOURCES: readonly PunchSource[] = ['self', 'manual', 'device', 'time_request', 'auto'];

export function stampIn(source: PunchSource, by: string | null = null) {
  return { clock_in_source: source, clock_in_recorded_by: by, clock_in_recorded_at: new Date() };
}

export function stampOut(source: PunchSource, by: string | null = null) {
  return { clock_out_source: source, clock_out_recorded_by: by, clock_out_recorded_at: new Date() };
}

export const CLEARED_IN = { clock_in_source: null, clock_in_recorded_by: null, clock_in_recorded_at: null };
export const CLEARED_OUT = { clock_out_source: null, clock_out_recorded_by: null, clock_out_recorded_at: null };

type Times = { clock_in?: Date | null; clock_out?: Date | null } | null | undefined;

/**
 * Stamps only the times that actually change. `undefined` in `next` leaves a time alone.
 * A replaced or removed time also marks the record as edited.
 */
export function stampChanges(previous: Times, next: NonNullable<Times>, source: PunchSource, by: string | null) {
  const changed = (side: 'clock_in' | 'clock_out') =>
    next[side] !== undefined && (next[side]?.getTime() ?? null) !== (previous?.[side]?.getTime() ?? null);
  const inChanged = changed('clock_in');
  const outChanged = changed('clock_out');
  const replaced = (inChanged && Boolean(previous?.clock_in)) || (outChanged && Boolean(previous?.clock_out));
  return {
    ...(inChanged ? (next.clock_in ? stampIn(source, by) : CLEARED_IN) : {}),
    ...(outChanged ? (next.clock_out ? stampOut(source, by) : CLEARED_OUT) : {}),
    ...(replaced ? { edited_at: new Date() } : {}),
  };
}
