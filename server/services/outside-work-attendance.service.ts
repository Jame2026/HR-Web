import { prisma } from '../config/database.js';
import { hoursWorked, settingsFromRows, WORK_SCHEDULE_KEYS, zonedParts } from './web-attendance-rules.js';

const day0 = (value: string) => new Date(`${value}T00:00:00.000Z`);
const addDay = (value: string) => {
  const date = new Date(`${value}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};
const subtractDays = (value: string, amount: number) => {
  const date = new Date(`${value}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - amount);
  return date.toISOString().slice(0, 10);
};
const seconds = (value: string) => {
  const [hour, minute, second] = value.split(':').map(Number);
  return hour * 3600 + minute * 60 + second;
};
const timeOfDay = (value: string) => new Date(`1970-01-01T${value}Z`);

/** Rebuilds attendance for an employee's currently checked-in outside-work tasks. */
export async function syncOutsideWorkAttendance(employeeId: string, now = new Date()): Promise<boolean> {
  const rows = await prisma.system_settings.findMany({ where: { key: { in: [...WORK_SCHEDULE_KEYS] } }, select: { key: true, value: true } });
  const settings = settingsFromRows(rows);
  const todayParts = zonedParts(now, settings.timezone);
  const today = todayParts.ymd;
  const tasks = await prisma.tasks.findMany({
    where: { assigned_to: employeeId, is_outside_work: true, work_status: 'checked_in', deleted_at: null },
    select: { id: true, title: true, work_checked_in_at: true, work_address: true }, orderBy: { work_checked_in_at: 'asc' },
  });
  if (!tasks.length) return false;

  const minDate = subtractDays(today, 59);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`outside-work-attendance:${employeeId}`}))`;
    const records = await tx.attendance_records.findMany({
      where: { employee_id: employeeId, date: { gte: day0(minDate), lte: day0(today) } },
      orderBy: { date: 'asc' },
    });
    const byDate = new Map(records.map((record) => [record.date.toISOString().slice(0, 10), record]));
    let changed = false;

    for (const task of tasks) {
      if (!task.work_checked_in_at) continue;
      const startParts = zonedParts(task.work_checked_in_at, settings.timezone);
      let date = startParts.ymd < minDate ? minDate : startParts.ymd;
      let days = 0;
      while (date <= today && days++ < 60) {
        const existing = byDate.get(date) ?? null;
        const isPast = date < today;
        const isToday = date === today;
        const isContinuation = startParts.ymd < today;
        const initialClockIn = date === startParts.ymd
          ? `${String(startParts.hh).padStart(2, '0')}:${String(startParts.mm).padStart(2, '0')}:${String(startParts.ss).padStart(2, '0')}`
          : '08:00:00';
        const autoNote = `Outside work: ${task.title} (Auto checkout at 6:00 PM, shift end 5:00 PM)`;

        if (isPast) {
          const clockIn = existing?.clock_in?.toISOString().slice(11, 19) || initialClockIn;
          const worked = hoursWorked(seconds(clockIn), 18 * 3600, settings.breakStartTime, settings.breakEndTime);
          if (!existing) {
            const created = await tx.attendance_records.create({ data: {
              employee_id: employeeId, date: day0(date), clock_in: timeOfDay(initialClockIn), clock_out: timeOfDay('18:00:00'),
              status: 'ontime', late_minutes: 0, hours_worked: worked,
              notes: autoNote,
            } });
            byDate.set(date, created); changed = true;
          } else if (!existing.clock_out) {
            const updated = await tx.attendance_records.update({ where: { id: existing.id }, data: {
              clock_out: timeOfDay('18:00:00'), hours_worked: worked,
              notes: existing.notes ? `${existing.notes}\n${autoNote}` : autoNote,
            } });
            byDate.set(date, updated); changed = true;
          }
        } else if (isToday) {
          const clockIn = isContinuation ? '08:00:00' : initialClockIn;
          const autoCheckout = todayParts.minutesOfDay >= 18 * 60;
          if (!existing) {
            const worked = autoCheckout ? hoursWorked(seconds(`${clockIn.slice(0, 5)}:00`), 18 * 3600, settings.breakStartTime, settings.breakEndTime) : null;
            const created = await tx.attendance_records.create({ data: {
              employee_id: employeeId, date: day0(date), clock_in: timeOfDay(clockIn),
              clock_out: autoCheckout ? timeOfDay('18:00:00') : null,
              status: 'ontime', late_minutes: 0, hours_worked: worked,
              notes: autoCheckout ? autoNote : `Outside work: ${task.title} (Outside working)`,
            } });
            byDate.set(date, created); changed = true;
          } else {
            const data: { clock_in?: Date; clock_out?: Date; late_minutes?: number; hours_worked?: number | null; notes?: string } = {};
            if (isContinuation && existing.clock_in?.toISOString().slice(11, 19) !== '08:00:00' && !existing.clock_out) {
              data.clock_in = timeOfDay('08:00:00'); data.late_minutes = 0;
              if (!existing.notes?.includes('Outside working')) data.notes = `Outside work: ${task.title} (Outside working)`;
            }
            if (autoCheckout && !existing.clock_out) {
              const clockInValue = data.clock_in?.toISOString().slice(11, 19) || existing.clock_in?.toISOString().slice(11, 19) || clockIn;
              data.clock_out = timeOfDay('18:00:00');
              data.hours_worked = hoursWorked(seconds(clockInValue), 18 * 3600, settings.breakStartTime, settings.breakEndTime);
              data.notes = existing.notes ? `${existing.notes}\nAuto checkout at 6:00 PM (shift end 5:00 PM)` : `Outside work: ${task.title} (Auto checkout at 6:00 PM, shift end 5:00 PM)`;
            }
            if (Object.keys(data).length) {
              const updated = await tx.attendance_records.update({ where: { id: existing.id }, data });
              byDate.set(date, updated); changed = true;
            }
          }
        }
        date = addDay(date);
      }
    }
    return changed;
  }, { timeout: 30000 });
}
