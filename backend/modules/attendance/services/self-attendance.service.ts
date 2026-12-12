import { OutsideCheckOutSchema, type OutsideCheckOutInput } from '../validators/attendance.validator.js';
import { prisma } from '../../../config/database.js';
import { ConflictError, ReasonRequiredError, ValidationError } from '../../../utils/http-error.js';
import {
  dayTimes, hhmm, hoursWorked, toMin, zonedParts,
} from './web-attendance-rules.js';
import {
  earlyCheckOut, earlyReasonMessage, lateCheckIn, lateReasonMessage, shiftWindowFor,
  type EarlyCheckOut, type LateCheckIn,
} from './shift-window.js';
import { earlyReasonRequired as policyEarlyRequired, exemptLateness, lateReasonRequired as policyLateRequired } from './attendance-reason-policy.js';
import { reasonPolicyForActor, type ReasonPolicyActor } from './attendance-reason-actor.js';
import { saveReasonColumns } from './attendance-record-reasons.js';
import { day0, loadDay, openOutsideWork } from './self-attendance-context.js';
import { closeOutsideSession } from './outside-checkout-session.js';
import { canCheckOutOutside, earlyLeaveForCheckout, outsideCheckoutBlockedReason } from './outside-checkout-rules.js';

export { loadDay, openOutsideWork };

const timeOfDay = (hhmmss: string) => new Date(`1970-01-01T${hhmmss}Z`);
const secondsOf = (t: string) => { const [h, m, s] = t.split(':').map(Number); return (h || 0) * 3600 + (m || 0) * 60 + (s || 0); };

/** The zoned instant for a calendar day plus a wall-clock time of day (e.g. an office clock-in). */
function zonedInstant(ymd: string, time: string, timeZone: string): Date {
  const [h = 0, m = 0, s = 0] = time.split(':').map(Number);
  const asUtc = Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)), h, m, s);
  const parts = zonedParts(new Date(asUtc), timeZone);
  const rendered = Date.UTC(Number(parts.ymd.slice(0, 4)), Number(parts.ymd.slice(5, 7)) - 1, Number(parts.ymd.slice(8, 10)), parts.hh, parts.mm, parts.ss);
  return new Date(asUtc + (asUtc - rendered));
}

/** Today's shift plus whether a reason is already required — the endpoint the UI asks before submitting. */
export async function myShiftToday(employeeId: string, now = new Date(), actor?: ReasonPolicyActor) {
  const { ctx, clock, lateExempt } = await loadDay(employeeId, now);
  const window = shiftWindowFor(ctx);
  // An exempt employee keeps this shift; only the late verdict is cleared.
  const late = exemptLateness(lateCheckIn(window, clock.minutesOfDay), lateExempt);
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
  const { ctx, clock, defaultWorkLocationId, lateExempt } = await loadDay(employeeId, now);
  const times = dayTimes(ctx);
  // Attendance may be recorded every day; calendars determine schedules, not scan eligibility.
  if (await openOutsideWork(employeeId, ctx.date)) throw new ConflictError('You have Working Outside today. Please check in through Working Outside.');

  const window = shiftWindowFor(ctx);
  const lateness = exemptLateness(lateCheckIn(window, clock.minutesOfDay), lateExempt);
  const policy = await reasonPolicyForActor(actor);
  const lateReason = (input.lateReason ?? '').trim();
  if (policyLateRequired(policy, lateness) && !lateReason) lateReasonRequired(lateness);

  const notes = input.notes?.trim() || '';

  const record = await prisma.$transaction(async (tx) => {
    // One check-in at a time per employee and day.
    const lockKey = `check-in:${employeeId}:${ctx.date}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    const outsideStart = new Date(`${ctx.date}T00:00:00.000Z`);
    const outsideEnd = new Date(outsideStart); outsideEnd.setUTCDate(outsideEnd.getUTCDate() + 1);
    const activeOutside = await tx.working_outside.findFirst({
      where: {
        employee_id: employeeId, deleted_at: null, work_status: 'checked_in',
        OR: [
          { work_date: day0(ctx.date) },
          { work_checked_in_at: { gte: outsideStart, lt: outsideEnd } },
          { created_at: { gte: outsideStart, lt: outsideEnd } },
        ],
      },
      select: { id: true },
    });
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

export async function outsideCheckoutContext(employeeId: string, actor?: ReasonPolicyActor) {
  const { ctx, clock } = await loadDay(employeeId);
  const window = shiftWindowFor(ctx);
  const early = earlyCheckOut(window, clock.minutesOfDay);
  const policy = await reasonPolicyForActor(actor);
  const earlyNeeded = policyEarlyRequired(policy, early);
  const record = await prisma.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null }, select: { clock_in: true, clock_out: true } });
  const outsideStart = new Date(`${ctx.date}T00:00:00.000Z`);
  const outsideEnd = new Date(outsideStart); outsideEnd.setUTCDate(outsideEnd.getUTCDate() + 1);
  const active = await prisma.working_outside.findFirst({
    where: {
      employee_id: employeeId, deleted_at: null, work_status: 'checked_in',
      OR: [
        { work_date: day0(ctx.date) },
        { work_checked_in_at: { gte: outsideStart, lt: outsideEnd } },
        { created_at: { gte: outsideStart, lt: outsideEnd } },
      ],
    },
    select: { id: true },
  });
  const taskBlocked = await openOutsideWork(employeeId, ctx.date);
  const gate = {
    hasClockOut: !!record?.clock_out,
    hasActiveOutsideSession: !!active,
    taskBlocked: !!taskBlocked,
  };
  const blockedReason = outsideCheckoutBlockedReason(gate);
  return {
    date: ctx.date, clockIn: hhmm(record?.clock_in), clockOut: hhmm(record?.clock_out),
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

async function finishCheckout(employeeId: string, input: ClockInput, now: Date, outside?: OutsideCheckOutInput, actor?: ReasonPolicyActor) {
  const { ctx, clock } = await loadDay(employeeId, now);
  const openOutside = await openOutsideWork(employeeId, ctx.date);
  if (openOutside && openOutside.work_status !== 'checked_in') throw new ConflictError('You have Working Outside today. Please check out through Working Outside.');

  const window = shiftWindowFor(ctx);
  const early = earlyCheckOut(window, clock.minutesOfDay);
  const policy = await reasonPolicyForActor(actor);
  const reason = input.earlyReason?.trim() || '';
  // Working-outside checkout never demands an early reason;
  const enforceEarlyReason = !outside;
  if (enforceEarlyReason && policyEarlyRequired(policy, early) && !reason) earlyReasonRequired(early);

  let earlyLeave = { earlyMinutes: early.earlyMinutes, isEarly: early.isEarly };
  const record = await prisma.$transaction(async (tx) => {
    const lockKey = `check-in:${employeeId}:${ctx.date}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    const outsideStart = new Date(`${ctx.date}T00:00:00.000Z`);
    const outsideEnd = new Date(outsideStart); outsideEnd.setUTCDate(outsideEnd.getUTCDate() + 1);
    const activeOutside = await tx.working_outside.findFirst({
      where: {
        employee_id: employeeId, deleted_at: null, work_status: 'checked_in',
        OR: [
          { work_date: day0(ctx.date) },
          { work_checked_in_at: { gte: outsideStart, lt: outsideEnd } },
          { created_at: { gte: outsideStart, lt: outsideEnd } },
        ],
      },
      select: { id: true, work_checked_in_at: true },
    });

    const today = await tx.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null } });
    // Office checkout needs a check-in. Outside checkout does not: ending the day away
    // from the office is itself the day's record, so the row is created below.
    if (!outside && !today?.clock_in) throw new ValidationError('Cannot check out without checking in first');
    if (today?.clock_out) throw new ConflictError('You have already checked out today');
    if (activeOutside) await closeOutsideSession(tx, { employeeId, ctx, input, outside, activeOutside, now });

    const inTime = hhmm(today?.clock_in ?? null);
    const inSeconds = today?.clock_in
      ? (today.clock_in instanceof Date ? secondsOf(today.clock_in.toISOString().slice(11, 19)) : toMin(inTime!) * 60)
      : null;
    const times = dayTimes(ctx);
    // Without a check-in there is no arrival instant, so no hours can be claimed.
    const hours = inSeconds === null ? 0 : hoursWorked(inSeconds, secondsOf(clock.time), times.breakStart, times.breakEnd);
    const outsideCoordinates = outside ? `${outside.latitude}, ${outside.longitude}` : '';
    earlyLeave = earlyLeaveForCheckout(Boolean(today?.clock_in), early);
    const notes = [today?.notes,
      ...(activeOutside ? ['[Work location] Office + Outside', '[Checkout location] Office', `Outside session ${activeOutside.id} ended at office ${clock.time}`] : []),
      ...(outside ? ['[Checkout location] Outside', `Outside checkout reason: ${outside.reason.replace(/\s+/g, ' ')}`,
        `Outside checkout location: ${(outside.address || outsideCoordinates).replace(/\s+/g, ' ')}`,
        `Outside checkout evidence: ${outside.attachment.url}`, `Outside checkout attachment: ${outside.attachment.name.replace(/\s+/g, ' ')}`] : []),
      ...(earlyLeave.earlyMinutes > 0 && reason ? [`Early checkout reason: ${reason}`] : []),
    ].filter(Boolean).join('\n') || null;
    const checkoutFields = {
      clock_out: timeOfDay(clock.time), hours_worked: hours, early_leave_minutes: earlyLeave.earlyMinutes, notes,
      current_status: 'checked_out',
      ...(activeOutside ? { clock_out_accuracy_m: input.accuracy, early_checkout_reason: reason || null } : {}),
      ...(outside ? { clock_out_accuracy_m: outside.accuracy, clock_out_branch_id: null, early_checkout_reason: reason || null } : {}),
      clock_out_latitude: input.latitude ?? null, clock_out_longitude: input.longitude ?? null,
    };
    const saved = today
      ? await tx.attendance_records.update({ where: { id: today.id }, data: checkoutFields })
      : await tx.attendance_records.create({ data: {
        employee_id: employeeId, date: day0(ctx.date), status: 'ontime', late_minutes: 0,
        ...checkoutFields, created_at: now, updated_at: now,
      } });
    await saveReasonColumns(tx, saved.id, null, { minutes: earlyLeave.earlyMinutes, isEarly: earlyLeave.isEarly, reason: reason || null });

    if (outside && !activeOutside) {
      const existingOutside = await tx.working_outside.findFirst({
        where: { employee_id: employeeId, work_date: day0(ctx.date), deleted_at: null, work_status: 'checked_out' },
        select: { id: true },
      });
      if (!existingOutside) {
        const employee = await tx.employees.findFirst({ where: { id: employeeId, deleted_at: null }, select: { branch_id: true } });
        if (!employee) throw new ValidationError('Employee record not found');
        const checkInInstant = inTime && today?.clock_in ? zonedInstant(ctx.date, inTime, ctx.settings.timezone) : null;
        await tx.working_outside.create({ data: {
          employee_id: employeeId, assigned_by: employeeId, branch_id: employee.branch_id,
          work_type: 'Outside Work',
          title: outside.reason ? outside.reason.slice(0, 200) : 'Working Outside',
          description: outside.reason || null,
          work_date: day0(ctx.date), status: 'done', work_status: 'checked_out',
          work_checked_in_at: checkInInstant, work_checked_out_at: now,
          work_lat: today?.clock_in_latitude ?? null, work_lng: today?.clock_in_longitude ?? null,
          work_accuracy_m: today?.clock_in_accuracy_m ?? null,
          work_check_out_lat: outside.latitude, work_check_out_lng: outside.longitude,
          work_check_out_accuracy_m: outside.accuracy, work_check_out_address: outside.address ?? null,
          work_check_out_media_urls: [outside.attachment.url],
          created_at: now, updated_at: now,
        } });
      }
    }
    return saved;
  });
  return {
    record, time: clock.time, date: ctx.date, earlyMinutes: earlyLeave.earlyMinutes, earlyLeave: earlyLeave.isEarly,
    hoursWorked: record.hours_worked, shiftEnd: window.endTime, hasShift: window.hasShift, scheduleSource: window.source,
    reasonSaved: Boolean(reason),
  };
}

export type { ShiftWindow } from './shift-window.js';
