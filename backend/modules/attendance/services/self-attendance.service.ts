
import { OutsideCheckOutSchema, type OutsideCheckOutInput } from '../validators/attendance.validator.js';
import { prisma } from '../../../config/database.js';
import { AppError, ConflictError, ReasonRequiredError, ValidationError } from '../../../utils/http-error.js';
import {
  dayTimes, hhmm, hoursWorked, settingsFromRows, siteSchedule, toMin, WORK_SCHEDULE_KEYS, zonedParts,
  type DayContext, type ShiftRow, type TemplateRow,
} from './web-attendance-rules.js';
import {
  earlyCheckOut, earlyReasonMessage, lateCheckIn, lateReasonMessage, shiftWindowFor,
  type EarlyCheckOut, type LateCheckIn, type ShiftWindow,
} from './shift-window.js';

const placeSelect = {
  name: true, latitude: true, longitude: true, geofence_radius_m: true, work_start_time: true, work_end_time: true,
  break_start_time: true, break_end_time: true, late_grace_minutes: true, early_leave_grace_minutes: true, is_four_punch_enabled: true,
} as const;
const timeOfDay = (hhmmss: string) => new Date(`1970-01-01T${hhmmss}Z`);
const day0 = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const secondsOf = (t: string) => { const [h, m, s] = t.split(':').map(Number); return (h || 0) * 3600 + (m || 0) * 60 + (s || 0); };

/** Schedule templates as the browser loads them: system setting first, then the legacy table. */
async function loadTemplates(): Promise<TemplateRow[]> {
  const setting = await prisma.system_settings.findUnique({ where: { key: 'schedule_templates' }, select: { value: true } });
  if (setting?.value) {
    try {
      const parsed = JSON.parse(setting.value);
      if (Array.isArray(parsed) && parsed.length) return parsed as TemplateRow[];
    } catch { /* fall back to the table */ }
  }
  const rows = await prisma.schedule_templates.findMany({ where: { deleted_at: null }, include: { schedule_template_assignments: { select: { employee_id: true } } } });
  return rows.map((row) => ({
    status: row.status === 'Disabled' ? 'Disabled' : 'Active',
    assigned_employee_ids: row.schedule_template_assignments.map((a) => a.employee_id),
    days: (row.days as Record<string, string> | null) || {
      mon: row.monday || 'OFF', tue: row.tuesday || 'OFF', wed: row.wednesday || 'OFF', thu: row.thursday || 'OFF',
      fri: row.friday || 'OFF', sat: row.saturday || 'OFF', sun: row.sunday || 'OFF',
    },
  }));
}

/** Everything the web rule needs for one employee today. */
export async function loadDay(employeeId: string, now = new Date()) {
  const settings = settingsFromRows(await prisma.system_settings.findMany({ where: { key: { in: WORK_SCHEDULE_KEYS } }, select: { key: true, value: true } }));
  const clock = zonedParts(now, settings.timezone);
  const date = clock.ymd;
  const emp = await prisma.employees.findFirst({
    where: { id: employeeId, deleted_at: null },
    select: { id: true, default_work_location_id: true, branches: { select: placeSelect }, work_locations: { select: placeSelect } },
  });
  if (!emp) throw new AppError('Employee record not found', 404);
  const hasSite = Boolean(emp.default_work_location_id && emp.work_locations);
  const site = siteSchedule(emp.branches, hasSite ? emp.work_locations : null);
  const assignment = await prisma.shift_assignments.findFirst({
    where: { employee_id: employeeId, deleted_at: null, shifts: { shift_date: day0(date), deleted_at: null } },
    select: { shifts: { select: { start_time: true, end_time: true } } },
  });
  const assignedShift = assignment?.shifts ? { start_time: hhmm(assignment.shifts.start_time)!, end_time: hhmm(assignment.shifts.end_time)! } : null;
  // Same list as /reference/shifts, which the browser matched template codes against.
  const shifts = await prisma.shifts.findMany({ select: { id: true, name: true, code: true, notes: true, time_table: true, late_grace_minutes: true, early_leave_grace_minutes: true } });
  const ctx: DayContext = { employeeId, date, settings, site, assignedShift, shifts: shifts as ShiftRow[], templates: await loadTemplates() };
  return { ctx, clock, defaultWorkLocationId: hasSite ? emp.default_work_location_id : null };
}

/** Today's shift plus whether a reason is already required — the endpoint the UI asks before submitting. */
export async function myShiftToday(employeeId: string, now = new Date()) {
  const { ctx, clock } = await loadDay(employeeId, now);
  const window = shiftWindowFor(ctx);
  const late = lateCheckIn(window, clock.minutesOfDay);
  const early = earlyCheckOut(window, clock.minutesOfDay);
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
    late: { required: late.required, minutes: late.lateMinutes, message: late.required ? lateReasonMessage(late) : null },
    early: { required: early.required, minutes: early.earlyMinutes, message: early.required ? earlyReasonMessage(early) : null },
    clockIn: hhmm(record?.clock_in),
    clockOut: hhmm(record?.clock_out),
  };
}

/** An outside-work task today that is not checked out blocks office check-in (same match as the browser). */
export async function openOutsideWork(employeeId: string, date: string) {
  const tasks = await prisma.tasks.findMany({
    where: { assigned_to: employeeId, is_outside_work: true, deleted_at: null },
    select: { id: true, due_date: true, work_status: true, work_checked_in_at: true, created_at: true },
  });
  const iso = (d: Date | null) => (d ? d.toISOString() : '');
  const task = tasks.find((t) => t.work_status === 'checked_in')
    || tasks.find((t) => iso(t.due_date).slice(0, 10) === date || iso(t.work_checked_in_at).startsWith(date))
    || tasks.find((t) => iso(t.created_at).startsWith(date) && t.work_status !== 'checked_out');
  return task && task.work_status !== 'checked_out' ? task : null;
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

async function saveReasonColumns(
  tx: { $executeRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<number> },
  recordId: string,
  late: { reason: string | null; isLate: boolean } | null,
  early: { minutes: number; isEarly: boolean; reason: string | null } | null,
) {
  if (late) {
    await tx.$executeRaw`
      UPDATE public.attendance_records
      SET late_reason = ${late.reason}, is_late = ${late.isLate}
      WHERE id = ${recordId}::uuid
    `;
  }
  if (early) {
    await tx.$executeRaw`
      UPDATE public.attendance_records
      SET early_minutes = ${early.minutes}, is_early_checkout = ${early.isEarly},
          early_checkout_reason = COALESCE(${early.reason}, early_checkout_reason)
      WHERE id = ${recordId}::uuid
    `;
  }
}

export async function checkIn(employeeId: string, input: ClockInput, now = new Date()) {
  const { ctx, clock, defaultWorkLocationId } = await loadDay(employeeId, now);
  const times = dayTimes(ctx);
  // Attendance may be recorded every day; calendars determine schedules, not scan eligibility.
  if (await openOutsideWork(employeeId, ctx.date)) throw new ConflictError('You have an outside work task today. Please check in via Task Management.');

  const window = shiftWindowFor(ctx);
  const lateness = lateCheckIn(window, clock.minutesOfDay);
  const lateReason = (input.lateReason ?? '').trim();
  if (lateness.required && !lateReason) lateReasonRequired(lateness);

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

export async function checkOut(employeeId: string, input: ClockInput, now = new Date()) {
  return finishCheckout(employeeId, input, now);
}

export async function outsideCheckoutContext(employeeId: string) {
  const { ctx, clock } = await loadDay(employeeId);
  const window = shiftWindowFor(ctx);
  const early = earlyCheckOut(window, clock.minutesOfDay);
  const record = await prisma.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null }, select: { clock_in: true, clock_out: true } });
  const active = await prisma.working_outside.findFirst({ where: { employee_id: employeeId, deleted_at: null, work_status: 'checked_in' }, select: { id: true } });
  const taskBlocked = await openOutsideWork(employeeId, ctx.date);
  return {
    date: ctx.date, clockIn: hhmm(record?.clock_in), clockOut: hhmm(record?.clock_out),
    shiftEnd: window.endTime || null,
    canCheckOut: !!record?.clock_in && !record.clock_out && !active && !taskBlocked,
    blockedReason: !record?.clock_in ? 'Check in for today before checking out outside.' : record.clock_out ? 'You have already checked out today.' : active ? 'End your active outside session before finishing the workday.' : taskBlocked ? 'You have an outside work assignment. Complete checkout through Task Management.' : null,
    earlyReasonRequired: early.required,
    earlyMinutes: early.earlyMinutes,
    earlyMessage: early.required ? earlyReasonMessage(early) : null,
  };
}

export async function outsideCheckOut(employeeId: string, input: OutsideCheckOutInput, now = new Date()) {
  const validated = OutsideCheckOutSchema.parse(input);
  return finishCheckout(employeeId, validated, now, validated);
}

async function finishCheckout(employeeId: string, input: ClockInput, now: Date, outside?: OutsideCheckOutInput) {
  const { ctx, clock } = await loadDay(employeeId, now);
  if (await openOutsideWork(employeeId, ctx.date)) throw new ConflictError('You have an outside work assignment today. Please check out via Task Management.');

  const window = shiftWindowFor(ctx);
  const early = earlyCheckOut(window, clock.minutesOfDay);
  const reason = input.earlyReason?.trim() || '';
  // Enforced for office and outside checkout alike: finishing before the shift end needs a reason.
  if (early.required && !reason) earlyReasonRequired(early);

  const record = await prisma.$transaction(async (tx) => {
    const lockKey = `check-in:${employeeId}:${ctx.date}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    const activeOutside = await tx.working_outside.findFirst({ where: { employee_id: employeeId, deleted_at: null, work_status: 'checked_in' }, select: { id: true, work_checked_in_at: true } });

    const today = await tx.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null } });
    if (!today?.clock_in) throw new ValidationError('Cannot check out without checking in first');
    if (today.clock_out) throw new ConflictError('You have already checked out today');
    if (activeOutside) {
      if (outside || !input.closeOutsideSession) throw new ConflictError('You are working outside. End your outside session before using office attendance.');
      const site = ctx.site;
      if (!site || site.latitude == null || site.longitude == null || !Number.isFinite(site.latitude) || !Number.isFinite(site.longitude))
        throw new ValidationError('A configured office geofence is required to finish outside work at the office.');
      const { latitude, longitude, accuracy, timestamp } = input;
      const radius = site.geofence_radius_m > 0 ? site.geofence_radius_m : 100;
      if (latitude == null || longitude == null || !Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
          accuracy == null || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > radius ||
          timestamp == null || !Number.isFinite(timestamp) || now.getTime() - timestamp > 60000 || timestamp > now.getTime() + 5000)
        throw new ValidationError('GEOREQ: A fresh, accurate GPS fix is required for office checkout.');
      const rad = (value: number) => value * Math.PI / 180;
      const a = Math.sin(rad(latitude - site.latitude) / 2) ** 2 + Math.cos(rad(latitude)) * Math.cos(rad(site.latitude)) * Math.sin(rad(longitude - site.longitude) / 2) ** 2;
      const distance = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      if (distance > radius) throw new ValidationError('GEOOUT: You must be within the office geofence to check out at the office.');
      if (!activeOutside.work_checked_in_at || zonedParts(activeOutside.work_checked_in_at, ctx.settings.timezone).ymd !== ctx.date)
        throw new ValidationError('This outside session began on another day. End it from Working Outside and ask HR to reconcile attendance.');
      const closed = await tx.working_outside.updateMany({
        where: { id: activeOutside.id, employee_id: employeeId, deleted_at: null, work_status: 'checked_in' },
        data: { work_status: 'checked_out', status: 'done', work_checked_out_at: now, updated_at: now,
          work_check_out_lat: latitude, work_check_out_lng: longitude, work_check_out_accuracy_m: accuracy,
          work_check_out_address: site.name },
      });
      if (closed.count !== 1) throw new ConflictError('Your outside session changed. Refresh attendance and retry.');
    }

    const inTime = hhmm(today.clock_in)!;
    const inSeconds = today.clock_in instanceof Date ? secondsOf(today.clock_in.toISOString().slice(11, 19)) : toMin(inTime) * 60;
    const times = dayTimes(ctx);
    const hours = hoursWorked(inSeconds, secondsOf(clock.time), times.breakStart, times.breakEnd);
    const notes = [today.notes,
      ...(activeOutside ? ['[Work location] Office + Outside', '[Checkout location] Office', `Outside session ${activeOutside.id} ended at office ${clock.time}`] : []),
      ...(outside ? ['[Checkout location] Outside', `Outside checkout reason: ${outside.reason.replace(/\s+/g, ' ')}`,
        `Outside checkout location: ${(outside.address || `${outside.latitude}, ${outside.longitude}`).replace(/\s+/g, ' ')}`,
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

export type { ShiftWindow };
