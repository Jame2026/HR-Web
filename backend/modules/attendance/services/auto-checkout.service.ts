import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';
import { stampOut } from './record-source.js';
import { loadDay, openOutsideWork } from './self-attendance.service.js';
import { clockOutEarly, dayTimes, hhmm, hoursWorked, toMin } from './web-attendance-rules.js';
import { advanceCheckout, AUTO_CHECKOUT_ALERT_DISTANCES_KEY, checkoutBand, resolveCheckoutDistances, type CheckoutState, type PositionInput } from './geofence-flow.js';

export interface AutoCheckoutPosition extends PositionInput { employeeId: string; recordId: string }
export interface CheckoutAlert { mode: 'checkout' | 'auto_checkout'; title: string; message: string }
const empty = () => ({ checkedOutCount: 0, processedRecords: 0, skippedInsideGeofence: 0, alert: null as CheckoutAlert | null, time: undefined as string | undefined });
const day0 = (date: string) => new Date(`${date}T00:00:00Z`);
const seconds = (time: string) => { const [h, m, s = 0] = time.split(':').map(Number); return h * 3600 + m * 60 + s; };

export class AutoCheckoutService {
  async run(now = new Date(), position?: AutoCheckoutPosition, userId?: string) {
    if (!position || !userId) return empty();
    return this.observe(position.employeeId, userId, position, now, position.recordId);
  }

  async observe(employeeId: string, userId: string, position: PositionInput, now = new Date(), recordId?: string) {
    const { ctx, clock, defaultWorkLocationId } = await loadDay(employeeId, now);
    if (ctx.override?.isOff || await openOutsideWork(employeeId, ctx.date)) return empty();
    const date = day0(ctx.date);
    const [employee, rows, overtime, assignments] = await Promise.all([
      prisma.employees.findUnique({ where: { id: employeeId }, select: { branch_id: true } }),
      prisma.system_settings.findMany({ where: { OR: [{ key: { in: ['auto_checkout_enabled', AUTO_CHECKOUT_ALERT_DISTANCES_KEY] } },
        { key: { startsWith: 'bu_auto_checkout_enabled_' } }, { key: { startsWith: 'site_auto_checkout_enabled_' } },
        { key: { startsWith: 'bu_auto_checkout_alert_distances_' } }, { key: { startsWith: 'site_auto_checkout_alert_distances_' } }] }, select: { key: true, value: true } }),
      prisma.overtime_records.findMany({ where: { employee_id: employeeId, status: 'approved', deleted_at: null,
        from_date: { lt: new Date(date.getTime() + 86400_000) }, to_date: { gte: date } }, select: { time_out: true } }),
      prisma.shift_assignments.findMany({ where: { employee_id: employeeId, deleted_at: null, shifts: { shift_date: date, deleted_at: null } }, select: { shifts: { select: { is_overnight: true, start_time: true, end_time: true, break_start: true, break_end: true, time_table: true, notes: true } } } }),
    ]);
    const dailyShifts = ctx.override ? [] : assignments.map(({ shifts }) => ({ start: hhmm(shifts.start_time), end: hhmm(shifts.end_time), overnight: shifts.is_overnight, break_start: shifts.break_start, break_end: shifts.break_end, time_table: shifts.time_table, notes: shifts.notes }));
    if (dailyShifts.some((shift) => shift.overnight || !shift.start || !shift.end || toMin(shift.end) <= toMin(shift.start))) return empty();
    // Attendance has one record per day: an afternoon assignment must prevent lunchtime checkout.
    const dailyCtx = dailyShifts.length ? { ...ctx, assignedShift: {
      start_time: dailyShifts.map((shift) => shift.start!).sort()[0],
      end_time: dailyShifts.map((shift) => shift.end!).sort().at(-1)!,
      ...(dailyShifts.length === 1 ? { break_start: dailyShifts[0].break_start, break_end: dailyShifts[0].break_end,
        time_table: dailyShifts[0].time_table, notes: dailyShifts[0].notes } : {}),
    } } : ctx;
    const times = dayTimes(dailyCtx);
    const shiftEnd = toMin(times.endTime);

    if (times.scheduleSource === 'default') return empty();
    if (shiftEnd <= toMin(times.startTime) || clock.minutesOfDay < shiftEnd
      || overtime.some((ot) => clock.minutesOfDay < ot.time_out.getUTCHours() * 60 + ot.time_out.getUTCMinutes())) return empty();
    const settings = new Map(rows.map((row) => [row.key, row.value]));
    const enabled = (settings.get(`site_auto_checkout_enabled_${defaultWorkLocationId}`)
      ?? settings.get(`bu_auto_checkout_enabled_${employee?.branch_id}`) ?? settings.get('auto_checkout_enabled')) !== 'false';
    if (!enabled) return empty();
    const alertsValue = settings.get(`site_auto_checkout_alert_distances_${defaultWorkLocationId}`)
      ?? settings.get(`bu_auto_checkout_alert_distances_${employee?.branch_id}`) ?? settings.get(AUTO_CHECKOUT_ALERT_DISTANCES_KEY);
    const distances = resolveCheckoutDistances(ctx.site?.geofence_radius_m, alertsValue);
    if (!distances) return empty();
    const band = checkoutBand(position, ctx.site, now, distances);
    if (!band) return empty();
    const policyKey = `${times.endTime}/${distances.first_m}/${distances.second_m}/${distances.radius_m}`;

    return prisma.$transaction(async (tx) => {
      const lockKey = `check-in:${employeeId}:${ctx.date}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
      const outsideStart = new Date(`${ctx.date}T00:00:00.000Z`);
      const outsideEnd = new Date(outsideStart); outsideEnd.setUTCDate(outsideEnd.getUTCDate() + 1);
      const outside = await tx.working_outside.findFirst({
        where: {
          employee_id: employeeId, deleted_at: null, work_status: 'checked_in',
          OR: [
            { work_date: new Date(`${ctx.date}T00:00:00.000Z`) },
            { work_checked_in_at: { gte: outsideStart, lt: outsideEnd } },
            { created_at: { gte: outsideStart, lt: outsideEnd } },
          ],
        },
        select: { id: true },
      });
      if (outside) return empty();
      // Coordinate with biometric and admin writes, which also honor PostgreSQL row locks.
      await tx.$executeRaw`SELECT id FROM public.attendance_records WHERE employee_id = ${employeeId}::uuid AND date = ${date} FOR UPDATE`;
      const record = await tx.attendance_records.findFirst({ where: { employee_id: employeeId, date, deleted_at: null, ...(recordId ? { id: recordId } : {}) } });
      if (!record?.clock_in || record.clock_out) return empty();
      const key = { employee_id: employeeId, date };
      const saved = await tx.attendance_geofence_days.findUnique({ where: { employee_id_date: key } });
      const previous = (saved?.state || {}) as CheckoutState;
      const { state, action } = advanceCheckout(previous.recordId === record.id && previous.policyKey === policyKey ? previous : {}, band);
      state.recordId = record.id;
      state.policyKey = policyKey;
      const result = { ...empty(), processedRecords: 1, skippedInsideGeofence: band === 'outside' ? 0 : 1 };

      if (action === 'auto-out') {
        const inSeconds = seconds(record.clock_in.toISOString().slice(11, 19));
        if (seconds(clock.time) <= inSeconds) return result;
        const updated = await tx.attendance_records.updateMany({ where: { id: record.id, employee_id: employeeId, clock_out: null, deleted_at: null }, data: {
          ...stampOut('auto'),
          clock_out: new Date(`1970-01-01T${clock.time}Z`),
          hours_worked: hoursWorked(inSeconds, seconds(clock.time), times.breakStart, times.breakEnd),
          early_leave_minutes: clockOutEarly(dailyCtx, clock.minutesOfDay).earlyMinutes,
          clock_out_latitude: position.latitude, clock_out_longitude: position.longitude, clock_out_accuracy_m: position.accuracy,
          notes: [record.notes, `Auto checkout at ${clock.time} (system; outside ${distances.radius_m}m zone)`].filter(Boolean).join('\n'),
        } });
        if (!updated.count) return result;
        result.checkedOutCount = 1; result.time = clock.time;
        result.alert = { mode: 'auto_checkout', title: 'Automatic Checkout Completed', message: `You left the ${distances.radius_m}m office zone after your shift ended at ${times.endTime}. Checkout time ${clock.time} saved.` };
      } else if (action === 'notify-first' || action === 'notify-second') {
        const threshold = action === 'notify-first' ? distances.first_m : distances.second_m;
        result.alert = { mode: 'checkout', title: `Checkout Reminder (${threshold}m)`,
          message: `You are at least ${threshold}m from the office after your shift ended at ${times.endTime}. Going beyond ${distances.radius_m}m will automatically check you out.` };
      }
      await tx.attendance_geofence_days.upsert({ where: { employee_id_date: key },
        create: { ...key, state: state as Prisma.InputJsonValue }, update: { state: state as Prisma.InputJsonValue } });
      if (result.alert) await tx.notifications.create({ data: { title: result.alert.title, message: result.alert.message,
        source: 'attendance', type: 'info', recipient_user_id: userId, entity_id: employeeId } });
      return result;
    });
  }
}
export const autoCheckoutService = new AutoCheckoutService();
