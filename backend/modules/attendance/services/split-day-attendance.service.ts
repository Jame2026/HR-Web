import type { Prisma } from '@prisma/client';
import { ConflictError, ValidationError } from '../../../utils/http-error.js';
import { CLEARED_OUT, stampIn, stampOut } from './record-source.js';
import { loadDay } from './self-attendance.service.js';
import { clockInLateness, clockOutEarly, dayTimes, hoursWorked, zonedParts } from './web-attendance-rules.js';
import { exemptLatenessStatus } from './attendance-reason-policy.js';
import type { ReasonPolicyActor } from './attendance-reason-actor.js';

const timeOfDay = (time: string) => new Date(`1970-01-01T${time}Z`);
const seconds = (time: string) => time.split(':').map(Number).reduce((n, value) => n * 60 + value, 0);
export const OUTSIDE_LOCATION = '[Work location] Outside';
export const MIXED_LOCATION = '[Work location] Office + Outside';
export const CHECKOUT_OUTSIDE_MARKER = '[Checkout location] Outside';

function appendLine(text: string, line: string): string {
  return text ? `${text}\n${line}` : line;
}

/** Runs in the outside punch transaction, using the same lock as office attendance. */
export async function syncSplitDayAttendance(
  tx: Prisma.TransactionClient,
  employeeId: string,
  mode: 'check_in' | 'check_out',
  input: { latitude: number | null; longitude: number | null; accuracy_m?: number | null; finish_day?: boolean; early_reason?: string },
  session: { id: string; work_checked_in_at: Date | null; work_lat?: unknown; work_lng?: unknown; work_accuracy_m?: number | null },
  now: Date,
  _actor?: ReasonPolicyActor,
  resolveDay: typeof loadDay = loadDay,
) {
  const { ctx, clock, defaultWorkLocationId, lateExempt } = await resolveDay(employeeId, now);
  const finishDay = input.finish_day !== false;
  if (mode === 'check_out' && (!session.work_checked_in_at || zonedParts(session.work_checked_in_at, ctx.settings.timezone).ymd !== ctx.date)) {
    if (input.finish_day !== true) return null; // Stale overnight sessions can end without changing today's attendance.
    throw new ValidationError('This outside session began on another day. End the session without finishing today’s attendance and ask HR to reconcile it.');
  }
  const date = new Date(`${ctx.date}T00:00:00Z`);
  const lockKey = `check-in:${employeeId}:${ctx.date}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
  let existing = await tx.attendance_records.findFirst({ where: { employee_id: employeeId, date, deleted_at: null } });
  if (existing?.clock_out) {
    if (mode === 'check_out' && input.finish_day !== true) return null;
    throw new ConflictError('Your attendance is already checked out for today. End the outside session without finishing attendance, or ask HR to correct it.');
  }
  if (mode === 'check_out' && !existing?.clock_in) {
    await syncSplitDayAttendance(tx, employeeId, 'check_in', { ...input,
      latitude: session.work_lat != null ? Number(session.work_lat) : null,
      longitude: session.work_lng != null ? Number(session.work_lng) : null,
      accuracy_m: session.work_accuracy_m ?? null,
    }, session, session.work_checked_in_at!, _actor, resolveDay);
    existing = await tx.attendance_records.findFirst({ where: { employee_id: employeeId, date, deleted_at: null } });
    if (!existing?.clock_in) throw new ValidationError('Could not recover attendance for this outside session. Ask HR to reconcile it.');
  }

  const mixed = existing?.notes?.includes(MIXED_LOCATION) || (existing?.clock_in && !existing.notes?.includes(OUTSIDE_LOCATION));
  const marker = mixed || (mode === 'check_out' && !finishDay) ? MIXED_LOCATION : OUTSIDE_LOCATION;
  const note = `[Outside session ${session.id}] ${mode === 'check_in' ? 'Check-in' : 'Check-out'} ${clock.time}`;
  const notes = [existing?.notes, existing?.notes?.includes(marker) ? null : marker, note].filter(Boolean).join('\n');
  if (mode === 'check_in') {
    if (existing?.clock_in) {
      return tx.attendance_records.update({ where: { id: existing.id }, data: { notes, current_status: 'outside_work' } });
    }
    // Same exemption as office check-in: the schedule stands, only the verdict is cleared.
    const late = exemptLatenessStatus(clockInLateness(ctx, clock.minutesOfDay), lateExempt);
    const data = {
      clock_in: timeOfDay(clock.time), clock_out: null, hours_worked: null,
      status: late.status, late_minutes: late.lateMinutes, early_leave_minutes: 0, early_checkout_reason: null,
      notes, work_location_id: defaultWorkLocationId, current_status: 'outside_work',
      clock_in_latitude: input.latitude, clock_in_longitude: input.longitude, clock_in_accuracy_m: input.accuracy_m ?? null,
      deleted_at: null, deleted_by: null,
      ...stampIn('self'), ...CLEARED_OUT, edited_at: null,
    };
    return tx.attendance_records.upsert({
      where: { employee_id_date: { employee_id: employeeId, date } },
      create: { employee_id: employeeId, date, ...data }, update: data,
    });
  }
  if (!finishDay) {
    return tx.attendance_records.update({ where: { id: existing!.id }, data: { notes, current_status: 'working' } });
  }
  const early = clockOutEarly(ctx, clock.minutesOfDay);
  const reason = input.early_reason?.trim() || null;
  const times = dayTimes(ctx);
  const clockIn = existing!.clock_in!.toISOString().slice(11, 19);
  const checkoutNotes = existing?.notes?.includes(CHECKOUT_OUTSIDE_MARKER)
    ? notes
    : appendLine(notes, CHECKOUT_OUTSIDE_MARKER);
  return tx.attendance_records.update({ where: { id: existing!.id }, data: {
    ...stampOut('self'),
    clock_out: timeOfDay(clock.time), current_status: 'checked_out',
    hours_worked: hoursWorked(seconds(clockIn), seconds(clock.time), times.breakStart, times.breakEnd),
    early_leave_minutes: early.earlyMinutes, early_checkout_reason: reason,
    notes: checkoutNotes,
    clock_out_latitude: input.latitude, clock_out_longitude: input.longitude, clock_out_accuracy_m: input.accuracy_m ?? null,
  } });
}
