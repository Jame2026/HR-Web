import type { Prisma } from '@prisma/client';
import { OutsideCheckOutSchema, type OutsideCheckOutInput } from '../validators/attendance.validator.js';
import { prisma } from '../../../config/database.js';
import { CLEARED_OUT, stampIn } from './record-source.js';
import { ConflictError, ForbiddenError, ReasonRequiredError, ValidationError } from '../../../utils/http-error.js';
import {
  dayTimes, hhmm, hoursWorked, type DayContext,
} from './web-attendance-rules.js';
import {
  checkInBlockReason, earlyCheckOut, earlyReasonMessage, lateCheckIn, lateReasonMessage, shiftWindowFor,
  type EarlyCheckOut, type LateCheckIn,
} from './shift-window.js';
import { earlyReasonRequired as policyEarlyRequired, exemptLateness, lateReasonRequired as policyLateRequired } from './attendance-reason-policy.js';
import { reasonPolicyForActor, type ReasonPolicyActor } from './attendance-reason-actor.js';
import { saveReasonColumns } from './attendance-record-reasons.js';
import { completedOutsideWorkToday, day0, loadDay, openOutsideWork } from './self-attendance-context.js';
import { closeOutsideSession } from './outside-checkout-session.js';
import { canCheckOutOutside, earlyLeaveForCheckout, outsideCheckoutBlockedReason } from './outside-checkout-rules.js';
import {
  buildCheckoutFields, buildCheckoutNotes, clockInSecondsForRecord, findActiveOutsideSession,
  recordOutsideCheckoutSession, secondsOf, timeOfDay,
} from './self-checkout-helpers.js';

export { loadDay, openOutsideWork };

/** Today's shift plus whether a reason is already required — the endpoint the UI asks before submitting. */
export async function myShiftToday(employeeId: string, now = new Date(), actor?: ReasonPolicyActor) {
  const { ctx, clock, lateExempt } = await loadDay(employeeId, now);
  const window = shiftWindowFor(ctx);
  // An exempt employee keeps this shift; only the late verdict is cleared.
  const late = exemptLateness(lateCheckIn(window, clock.minutesOfDay), lateExempt);
  const early = earlyCheckOut(window, clock.minutesOfDay);
  // The role controls whether the reason is demanded; the shift still decides what is late or early.
  const policy = await reasonPolicyForActor(actor);
  // Never ask for a late reason when the check-in is going to be refused.
  const lateNeeded = !checkInBlockReason(window) && policyLateRequired(policy, late);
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
  const { ctx, clock, defaultWorkLocationId, lateExempt } = await loadDay(employeeId, now);
  const times = dayTimes(ctx);
  if (await openOutsideWork(employeeId, ctx.date)) throw new ConflictError('You have Working Outside today. Please check in through Working Outside.');

  // Employees work by their shift. Device punches are stored elsewhere and are not refused.
  const window = shiftWindowFor(ctx);
  const blocked = checkInBlockReason(window);
  if (blocked) throw new ForbiddenError(blocked);
  const lateness = exemptLateness(lateCheckIn(window, clock.minutesOfDay), lateExempt);
  const policy = await reasonPolicyForActor(actor);
  const lateReason = (input.lateReason ?? '').trim();
  if (policyLateRequired(policy, lateness) && !lateReason) lateReasonRequired(lateness);

  const notes = input.notes?.trim() || '';

  const record = await prisma.$transaction(async (tx) => {
    // One check-in at a time per employee and day.
    const lockKey = `check-in:${employeeId}:${ctx.date}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    const activeOutside = await findActiveOutsideSession(tx, employeeId, ctx.date);
    if (activeOutside) throw new ConflictError('You are working outside. End your outside session before using office attendance.');
    const existing = await tx.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null }, select: { clock_in: true, clock_out: true } });
    if (existing?.clock_in) throw new ConflictError('You have already checked in today');
    // The day was already closed, e.g. by an outside checkout with no check-in.
    if (existing?.clock_out) throw new ConflictError('You have already finished this day');
    const data = {
      clock_in: timeOfDay(clock.time), status: lateness.isLate ? 'late' : 'ontime', late_minutes: lateness.lateMinutes,
      notes: notes || null, work_location_id: defaultWorkLocationId,
      clock_in_latitude: input.latitude ?? null, clock_in_longitude: input.longitude ?? null,
      deleted_at: null, deleted_by: null,
      ...stampIn('self'), ...CLEARED_OUT, edited_at: null,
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

export async function outsideCheckoutContext(employeeId: string, _actor?: ReasonPolicyActor) {
  const { ctx } = await loadDay(employeeId);
  const window = shiftWindowFor(ctx);
  const record = await prisma.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null }, select: { clock_in: true, clock_out: true } });
  const active = await findActiveOutsideSession(prisma, employeeId, ctx.date);
  const taskBlocked = await openOutsideWork(employeeId, ctx.date);
  let effectiveClockOut = record?.clock_out ?? null;
  if (!effectiveClockOut && !active) {
    const clockInTime = record?.clock_in ? record.clock_in.toISOString().slice(11, 19) : null;
    const completed = await completedOutsideWorkToday(employeeId, ctx.date, ctx.settings.timezone, clockInTime);
    if (completed) effectiveClockOut = timeOfDay(completed.clockOutTime);
  }
  const gate = {
    hasClockOut: !!effectiveClockOut,
    hasActiveOutsideSession: !!active,
    taskBlocked: !!taskBlocked,
  };
  const blockedReason = outsideCheckoutBlockedReason(gate);
  return {
    date: ctx.date, clockIn: hhmm(record?.clock_in), clockOut: hhmm(effectiveClockOut),
    shiftEnd: window.endTime || null,
    // A day with no punch can still be closed from outside, so hasClockIn is reported, not required.
    hasClockIn: !!record?.clock_in,
    canCheckOut: canCheckOutOutside(gate),
    blockedReason,
    // Outside checkout never demands an early reason, so the context always reports false.
    earlyReasonRequired: false,
  };
}

export async function outsideCheckOut(employeeId: string, input: OutsideCheckOutInput, now = new Date(), actor?: ReasonPolicyActor) {
  const validated = OutsideCheckOutSchema.parse(input);
  return finishCheckout(employeeId, validated, now, validated, actor);
}

async function persistCheckout(
  tx: Prisma.TransactionClient,
  params: { employeeId: string; ctx: DayContext; input: ClockInput; outside?: OutsideCheckOutInput; early: EarlyCheckOut; reason: string; now: Date; clockTime: string },
) {
  const { employeeId, ctx, input, outside, early, reason, now, clockTime } = params;
  const lockKey = `check-in:${employeeId}:${ctx.date}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
  const activeOutside = await findActiveOutsideSession(tx, employeeId, ctx.date);
  const today = await tx.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null } });
  // Office checkout needs a check-in. Outside checkout does not: ending the day away
  // from the office is itself the day's record, so the row is created below.
  if (!outside && !today?.clock_in) throw new ValidationError('Cannot check out without checking in first');
  if (today?.clock_out) throw new ConflictError('You have already checked out today');
  if (activeOutside) await closeOutsideSession(tx, { employeeId, ctx, input, outside, activeOutside, now });

  const inTime = hhmm(today?.clock_in ?? null);
  const inSeconds = clockInSecondsForRecord(today?.clock_in, inTime);
  const times = dayTimes(ctx);
  // Without a check-in there is no arrival instant, so no hours can be claimed.
  const hours = inSeconds === null ? 0 : hoursWorked(inSeconds, secondsOf(clockTime), times.breakStart, times.breakEnd);
  const earlyLeave = earlyLeaveForCheckout(Boolean(today?.clock_in), early);
  const notes = buildCheckoutNotes({
    existingNotes: today?.notes, activeOutsideId: activeOutside?.id ?? null, outside, checkoutTime: clockTime, earlyMinutes: earlyLeave.earlyMinutes, reason,
  });
  const checkoutFields = buildCheckoutFields({
    checkoutTime: timeOfDay(clockTime), hours, earlyMinutes: earlyLeave.earlyMinutes, notes, input, activeOutsideId: activeOutside?.id ?? null, outside, reason,
  });
  const saved = today
    ? await tx.attendance_records.update({ where: { id: today.id }, data: checkoutFields })
    : await tx.attendance_records.create({
      data: { employee_id: employeeId, date: day0(ctx.date), status: 'ontime', late_minutes: 0, ...checkoutFields, created_at: now, updated_at: now },
    });
  await saveReasonColumns(tx, saved.id, null, { minutes: earlyLeave.earlyMinutes, isEarly: earlyLeave.isEarly, reason: reason || null });
  if (outside && !activeOutside) {
    await recordOutsideCheckoutSession(tx, { employeeId, ctx, outside, today, inTime, now });
  }
  return { saved, earlyLeave };
}

async function finishCheckout(employeeId: string, input: ClockInput, now: Date, outside?: OutsideCheckOutInput, actor?: ReasonPolicyActor) {
  const { ctx, clock } = await loadDay(employeeId, now);
  if (outside) {
    const openOutside = await openOutsideWork(employeeId, ctx.date);
    if (openOutside && openOutside.work_status !== 'checked_in') {
      throw new ConflictError('You have Working Outside today. Please check out through Working Outside.');
    }
  }

  const window = shiftWindowFor(ctx);
  const early = earlyCheckOut(window, clock.minutesOfDay);
  const policy = await reasonPolicyForActor(actor);
  const reason = input.earlyReason?.trim() || '';
  // Working-outside checkout never demands an early reason.
  const enforceEarlyReason = !outside;
  if (enforceEarlyReason && policyEarlyRequired(policy, early) && !reason) earlyReasonRequired(early);

  const { saved, earlyLeave } = await prisma.$transaction((tx) => persistCheckout(tx, {
    employeeId, ctx, input, outside, early, reason, now, clockTime: clock.time,
  }));
  return {
    record: saved, time: clock.time, date: ctx.date, earlyMinutes: earlyLeave.earlyMinutes, earlyLeave: earlyLeave.isEarly,
    hoursWorked: saved.hours_worked, shiftEnd: window.endTime, hasShift: window.hasShift, scheduleSource: window.source,
    reasonSaved: Boolean(reason),
  };
}

export type { ShiftWindow } from './shift-window.js';
