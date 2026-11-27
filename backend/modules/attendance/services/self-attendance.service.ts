/**
 * Web/mobile clock-in and clock-out for the signed-in employee (POST /attendance/check-in, /check-out).
 * The server takes the time from its own clock and applies the web rule in web-attendance-rules.ts;
 * the browser only sends location, notes and an early-leave reason.
 */
import { OutsideCheckOutSchema, type OutsideCheckOutInput } from '../validators/attendance.validator.js';
import { prisma } from '../../../config/database.js';
import { AppError, ConflictError, ValidationError } from '../../../utils/http-error.js';
import {
  clockInLateness, clockOutEarly, dayTimes, hhmm, hoursWorked, settingsFromRows, siteSchedule, toMin, WORK_SCHEDULE_KEYS, zonedParts,
  type DayContext, type ShiftRow, type TemplateRow,
} from './web-attendance-rules.js';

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

export interface ClockInput { latitude?: number; longitude?: number; notes?: string; earlyReason?: string; accuracy?: number; closeOutsideSession?: boolean; timestamp?: number }

export async function checkIn(employeeId: string, input: ClockInput, now = new Date()) {
  const { ctx, clock, defaultWorkLocationId } = await loadDay(employeeId, now);
  const times = dayTimes(ctx);
  // Attendance may be recorded every day; calendars determine schedules, not scan eligibility.
  if (await openOutsideWork(employeeId, ctx.date)) throw new ConflictError('You have an outside work task today. Please check in via Task Management.');
  const lateness = clockInLateness(ctx, clock.minutesOfDay);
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
      clock_in: timeOfDay(clock.time), status: lateness.status, late_minutes: lateness.lateMinutes,
      notes: notes || null, work_location_id: defaultWorkLocationId,
      clock_in_latitude: input.latitude ?? null, clock_in_longitude: input.longitude ?? null,
      deleted_at: null, deleted_by: null,
    };
    // A removed record for today is replaced, as the browser's upsert did.
    return tx.attendance_records.upsert({
      where: { employee_id_date: { employee_id: employeeId, date: day0(ctx.date) } },
      create: { employee_id: employeeId, date: day0(ctx.date), ...data },
      update: data,
    });
  });
  return { record, time: clock.time, date: ctx.date, rawLateMinutes: lateness.rawLateMinutes, lateGraceMinutes: times.lateGrace, workStartTime: times.startTime };
}

export async function checkOut(employeeId: string, input: ClockInput, now = new Date()) {
  return finishCheckout(employeeId, input, now);
}

export async function outsideCheckoutContext(employeeId: string) {
  const { ctx, clock } = await loadDay(employeeId);
  const record = await prisma.attendance_records.findFirst({ where: { employee_id: employeeId, date: day0(ctx.date), deleted_at: null }, select: { clock_in: true, clock_out: true } });
  const active = await prisma.working_outside.findFirst({ where: { employee_id: employeeId, deleted_at: null, work_status: 'checked_in' }, select: { id: true } });
  const taskBlocked = await openOutsideWork(employeeId, ctx.date);
  return { date: ctx.date, clockIn: hhmm(record?.clock_in), clockOut: hhmm(record?.clock_out),
    canCheckOut: !!record?.clock_in && !record.clock_out && !active && !taskBlocked,
    blockedReason: !record?.clock_in ? 'Check in for today before checking out outside.' : record.clock_out ? 'You have already checked out today.' : active ? 'End your active outside session before finishing the workday.' : taskBlocked ? 'You have an outside work assignment. Complete checkout through Task Management.' : null,
    earlyReasonRequired: clockOutEarly(ctx, clock.minutesOfDay).needsReason };
}

export async function outsideCheckOut(employeeId: string, input: OutsideCheckOutInput, now = new Date()) {
  const validated = OutsideCheckOutSchema.parse(input);
  return finishCheckout(employeeId, validated, now, validated);
}

async function finishCheckout(employeeId: string, input: ClockInput, now: Date, outside?: OutsideCheckOutInput) {
  const { ctx, clock } = await loadDay(employeeId, now);
  if (await openOutsideWork(employeeId, ctx.date)) throw new ConflictError('You have an outside work assignment today. Please check out via Task Management.');
  const early = clockOutEarly(ctx, clock.minutesOfDay);
  const reason = input.earlyReason?.trim() || '';
  if (outside && early.needsReason && !reason) throw new ValidationError('Enter an early checkout reason to finish before your shift ends.');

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
      if (early.needsReason && !reason) throw new ValidationError('Enter an early checkout reason to finish before your shift ends.');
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
    const hours = hoursWorked(inSeconds, secondsOf(clock.time), early.times.breakStart, early.times.breakEnd);
    const notes = [today.notes,
      ...(activeOutside ? ['[Work location] Office + Outside', '[Checkout location] Office', `Outside session ${activeOutside.id} ended at office ${clock.time}`] : []),
      ...(outside ? ['[Checkout location] Outside', `Outside checkout reason: ${outside.reason.replace(/\s+/g, ' ')}`,
        `Outside checkout location: ${(outside.address || `${outside.latitude}, ${outside.longitude}`).replace(/\s+/g, ' ')}`,
        `Outside checkout evidence: ${outside.attachment.url}`, `Outside checkout attachment: ${outside.attachment.name.replace(/\s+/g, ' ')}`] : []),
      ...(early.earlyMinutes > 0 && reason ? [`Early checkout reason: ${reason}`] : []),
    ].filter(Boolean).join('\n') || null;
    return tx.attendance_records.update({
      where: { id: today.id },
      data: {
        clock_out: timeOfDay(clock.time), hours_worked: hours, early_leave_minutes: early.earlyMinutes, notes,
        current_status: 'checked_out',
        ...(activeOutside ? { clock_out_accuracy_m: input.accuracy, early_checkout_reason: reason || null } : {}),
        ...(outside ? { clock_out_accuracy_m: outside.accuracy, clock_out_branch_id: null, early_checkout_reason: reason || null } : {}),
        clock_out_latitude: input.latitude ?? null, clock_out_longitude: input.longitude ?? null,
      },
    });
  });
  return { record, time: clock.time, date: ctx.date, earlyMinutes: early.earlyMinutes, earlyLeave: early.needsReason, hoursWorked: record.hours_worked };
}
