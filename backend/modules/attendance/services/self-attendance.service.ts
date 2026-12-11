import { OutsideCheckOutSchema, type OutsideCheckOutInput } from '../validators/attendance.validator.js';
import { prisma } from '../../../config/database.js';
import { ConflictError, ReasonRequiredError, ValidationError } from '../../../utils/http-error.js';
import {
  dayTimes, hhmm, hoursWorked, toMin,
} from './web-attendance-rules.js';
import {
  earlyCheckOut, earlyReasonMessage, lateCheckIn, lateReasonMessage, shiftWindowFor,
  type EarlyCheckOut, type LateCheckIn,
} from './shift-window.js';
import { earlyReasonRequired as policyEarlyRequired, lateReasonRequired as policyLateRequired } from './attendance-reason-policy.js';
import { reasonPolicyForActor, type ReasonPolicyActor } from './attendance-reason-actor.js';
import { saveReasonColumns } from './attendance-record-reasons.js';
import { day0, loadDay, openOutsideWork } from './self-attendance-context.js';
import { closeOutsideSession } from './outside-checkout-session.js';

export { loadDay, openOutsideWork };

const timeOfDay = (hhmmss: string) => new Date(`1970-01-01T${hhmmss}Z`);
const secondsOf = (t: string) => { const [h, m, s] = t.split(':').map(Number); return (h || 0) * 3600 + (m || 0) * 60 + (s || 0); };

/** Today's shift plus whether a reason is already required — the endpoint the UI asks before submitting. */
export async function myShiftToday(employeeId: string, now = new Date(), actor?: ReasonPolicyActor) {
  const { ctx, clock } = await loadDay(employeeId, now);
  const window = shiftWindowFor(ctx);
  const late = lateCheckIn(window, clock.minutesOfDay);
  const early = earlyCheckOut(window, clock.minutesOfDay);
  // The role controls whether the reason is demanded; the shift still decides what is late or early.
  const policy = await reasonPolicyForActor(actor);
  const lateNeeded = policyLateRequired(policy, late);
  const earlyNeeded = policyEarlyRequired(policy, early);
  const record = await prisma.attendance_records.findFirst({
    where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null },
    select: { clock_in: true, clock_out: true },
  });
  return {
    date: ctx.date,
    timezone: window.timezone,
    hasShift: window.hasShift,
    isOff: window.isOff,
    scheduleSource: window.source,
    shiftStart: window.startTime || null,
    shiftEnd: window.endTime || null,
    overnight: window.overnight,
    graceMinutes: window.graceMinutes,
    serverTime: clock.time,
    // Current state of the rule, so the modal can open before the request is sent.
    late: { required: lateNeeded, minutes: late.lateMinutes, message: lateNeeded ? lateReasonMessage(late) : null },
    early: { required: earlyNeeded, minutes: early.earlyMinutes, message: earlyNeeded ? earlyReasonMessage(early) : null },
    clockIn: hhmm(record?.clock_in),
    clockOut: hhmm(record?.clock_out),
  };
}

export interface ClockInput {
  latitude?: number; longitude?: number; notes?: string; earlyReason?: string; lateReason?: string;
  accuracy?: number; closeOutsideSession?: boolean; timestamp?: number;
}

/** 422 asking for the late reason; carries the shift and the minutes so the UI can phrase it. */
function lateReasonRequired(info: LateCheckIn): never {
  throw new ReasonRequiredError(lateReasonMessage(info), {
    code: 'LATE_REASON_REQUIRED',
    shiftStart: info.shiftStart,
    minutesLate: info.lateMinutes,
    graceMinutes: info.graceMinutes,
  });
}

function earlyReasonRequired(info: EarlyCheckOut): never {
  throw new ReasonRequiredError(earlyReasonMessage(info), {
    code: 'EARLY_CHECKOUT_REASON_REQUIRED',
    shiftEnd: info.shiftEnd,
    minutesEarly: info.earlyMinutes,
  });
}

export async function checkIn(employeeId: string, input: ClockInput, now = new Date(), actor?: ReasonPolicyActor) {
  const { ctx, clock, defaultWorkLocationId } = await loadDay(employeeId, now);
  const times = dayTimes(ctx);
  // Attendance may be recorded every day; calendars determine schedules, not scan eligibility.
  if (await openOutsideWork(employeeId, ctx.date)) throw new ConflictError('You have Working Outside today. Please check in through Working Outside.');

  const window = shiftWindowFor(ctx);
  const lateness = lateCheckIn(window, clock.minutesOfDay);
  const policy = await reasonPolicyForActor(actor);
  const lateReason = (input.lateReason ?? '').trim();
  if (policyLateRequired(policy, lateness) && !lateReason) lateReasonRequired(lateness);

  const notes = input.notes?.trim() || '';

  const record = await prisma.$transaction(async (tx) => {
    // One check-in at a time per employee and day.
    const lockKey = `check-in:${employeeId}:${ctx.date}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    const activeOutside = await tx.working_outside.findFirst({ where: { employee_id: employeeId, deleted_at: null, work_status: 'checked_in' }, select: { id: true } });
    if (activeOutside) throw new ConflictError('You are working outside. End your outside session before using office attendance.');
    const existing = await tx.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null }, select: { clock_in: true } });
    if (existing?.clock_in) throw new ConflictError('You have already checked in today');
    const data = {
      clock_in: timeOfDay(clock.time), status: lateness.isLate ? 'late' : 'ontime', late_minutes: lateness.lateMinutes,
      notes: notes || null, work_location_id: defaultWorkLocationId,
      clock_in_latitude: input.latitude ?? null, clock_in_longitude: input.longitude ?? null,
      deleted_at: null, deleted_by: null,
    };
    // A removed record for today is replaced, as the browser's upsert did.
    const saved = await tx.attendance_records.upsert({
      where: { employee_id_date: { employee_id: employeeId, date: day0(ctx.date) } },
      create: { employee_id: employeeId, date: day0(ctx.date), ...data },
      update: data,
    });
    await saveReasonColumns(tx, saved.id, { reason: lateReason || null, isLate: lateness.isLate }, null);
    return saved;
  });

  return {
    record, time: clock.time, date: ctx.date, rawLateMinutes: lateness.lateMinutes, lateGraceMinutes: times.lateGrace,
    workStartTime: times.startTime, shiftStart: window.startTime, hasShift: window.hasShift, scheduleSource: window.source,
    reasonSaved: Boolean(lateReason),
  };
}

export async function checkOut(employeeId: string, input: ClockInput, now = new Date(), actor?: ReasonPolicyActor) {
  return finishCheckout(employeeId, input, now, undefined, actor);
}

function outsideCheckoutBlockedReason(state: {
  hasClockIn: boolean; hasClockOut: boolean; hasActiveOutsideSession: boolean; taskBlocked: boolean;
}): string | null {
  if (!state.hasClockIn) return 'Check in for today before checking out outside.';
  if (state.hasClockOut) return 'You have already checked out today.';
  if (state.hasActiveOutsideSession) return 'End your active outside session before finishing the workday.';
  if (state.taskBlocked) return 'You have Working Outside today. Check out of it before finishing the workday.';
  return null;
}

export async function outsideCheckoutContext(employeeId: string, actor?: ReasonPolicyActor) {
  const { ctx, clock } = await loadDay(employeeId);
  const window = shiftWindowFor(ctx);
  const early = earlyCheckOut(window, clock.minutesOfDay);
  const policy = await reasonPolicyForActor(actor);
  const earlyNeeded = policyEarlyRequired(policy, early);
  const record = await prisma.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null }, select: { clock_in: true, clock_out: true } });
  const active = await prisma.working_outside.findFirst({ where: { employee_id: employeeId, deleted_at: null, work_status: 'checked_in' }, select: { id: true } });
  const taskBlocked = await openOutsideWork(employeeId, ctx.date);
  const blockedReason = outsideCheckoutBlockedReason({
    hasClockIn: !!record?.clock_in,
    hasClockOut: !!record?.clock_out,
    hasActiveOutsideSession: !!active,
    taskBlocked: !!taskBlocked,
  });
  return {
    date: ctx.date, clockIn: hhmm(record?.clock_in), clockOut: hhmm(record?.clock_out),
    shiftEnd: window.endTime || null,
    canCheckOut: !!record?.clock_in && !record.clock_out && !active && !taskBlocked,
    blockedReason,
    earlyReasonRequired: earlyNeeded,
    earlyMinutes: early.earlyMinutes,
    earlyMessage: earlyNeeded ? earlyReasonMessage(early) : null,
  };
}

export async function outsideCheckOut(employeeId: string, input: OutsideCheckOutInput, now = new Date(), actor?: ReasonPolicyActor) {
  const validated = OutsideCheckOutSchema.parse(input);
  return finishCheckout(employeeId, validated, now, validated, actor);
}

async function finishCheckout(employeeId: string, input: ClockInput, now: Date, outside?: OutsideCheckOutInput, actor?: ReasonPolicyActor) {
  const { ctx, clock } = await loadDay(employeeId, now);
  // An active session is handled below: office checkout may close it (closeOutsideSession);
  // otherwise closeOutsideSession() refuses. Only a not-yet-started record blocks here.
  const openOutside = await openOutsideWork(employeeId, ctx.date);
  if (openOutside && openOutside.work_status !== 'checked_in') throw new ConflictError('You have Working Outside today. Please check out through Working Outside.');

  const window = shiftWindowFor(ctx);
  const early = earlyCheckOut(window, clock.minutesOfDay);
  const policy = await reasonPolicyForActor(actor);
  const reason = input.earlyReason?.trim() || '';
  if (policyEarlyRequired(policy, early) && !reason) earlyReasonRequired(early);

  const record = await prisma.$transaction(async (tx) => {
    const lockKey = `check-in:${employeeId}:${ctx.date}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    const activeOutside = await tx.working_outside.findFirst({ where: { employee_id: employeeId, deleted_at: null, work_status: 'checked_in' }, select: { id: true, work_checked_in_at: true } });

    const today = await tx.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null } });
    if (!today?.clock_in) throw new ValidationError('Cannot check out without checking in first');
    if (today.clock_out) throw new ConflictError('You have already checked out today');
    if (activeOutside) await closeOutsideSession(tx, { employeeId, ctx, input, outside, activeOutside, now });

    const inTime = hhmm(today.clock_in)!;
    const inSeconds = today.clock_in instanceof Date ? secondsOf(today.clock_in.toISOString().slice(11, 19)) : toMin(inTime) * 60;
    const times = dayTimes(ctx);
    const hours = hoursWorked(inSeconds, secondsOf(clock.time), times.breakStart, times.breakEnd);
    const outsideCoordinates = outside ? `${outside.latitude}, ${outside.longitude}` : '';
    const notes = [today.notes,
      ...(activeOutside ? ['[Work location] Office + Outside', '[Checkout location] Office', `Outside session ${activeOutside.id} ended at office ${clock.time}`] : []),
      ...(outside ? ['[Checkout location] Outside', `Outside checkout reason: ${outside.reason.replace(/\s+/g, ' ')}`,
        `Outside checkout location: ${(outside.address || outsideCoordinates).replace(/\s+/g, ' ')}`,
        `Outside checkout evidence: ${outside.attachment.url}`, `Outside checkout attachment: ${outside.attachment.name.replace(/\s+/g, ' ')}`] : []),
      ...(early.earlyMinutes > 0 && reason ? [`Early checkout reason: ${reason}`] : []),
    ].filter(Boolean).join('\n') || null;
    const saved = await tx.attendance_records.update({
      where: { id: today.id },
      data: {
        clock_out: timeOfDay(clock.time), hours_worked: hours, early_leave_minutes: early.earlyMinutes, notes,
        current_status: 'checked_out',
        ...(activeOutside ? { clock_out_accuracy_m: input.accuracy, early_checkout_reason: reason || null } : {}),
        ...(outside ? { clock_out_accuracy_m: outside.accuracy, clock_out_branch_id: null, early_checkout_reason: reason || null } : {}),
        clock_out_latitude: input.latitude ?? null, clock_out_longitude: input.longitude ?? null,
      },
    });
    await saveReasonColumns(tx, saved.id, null, { minutes: early.earlyMinutes, isEarly: early.isEarly, reason: reason || null });
    return saved;
  });
  return {
    record, time: clock.time, date: ctx.date, earlyMinutes: early.earlyMinutes, earlyLeave: early.isEarly,
    hoursWorked: record.hours_worked, shiftEnd: window.endTime, hasShift: window.hasShift, scheduleSource: window.source,
    reasonSaved: Boolean(reason),
  };
}

export type { ShiftWindow } from './shift-window.js';
