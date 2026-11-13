import { prisma } from '../../../config/database.js';
import type { Prisma, attendance_records } from '@prisma/client';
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
type Transaction = Prisma.TransactionClient;
type Settings = ReturnType<typeof settingsFromRows>;
type Task = { title: string; work_checked_in_at: Date | null };
type TodayUpdate = { clock_in?: Date; clock_out?: Date; late_minutes?: number; hours_worked?: number | null; notes?: string };

function initialClockIn(date: string, start: ReturnType<typeof zonedParts>): string {
  return date === start.ymd
    ? `${String(start.hh).padStart(2, '0')}:${String(start.mm).padStart(2, '0')}:${String(start.ss).padStart(2, '0')}`
    : '08:00:00';
}

async function syncPastDay(tx: Transaction, employeeId: string, date: string, task: Task, existing: attendance_records | null, clockIn: string, settings: Settings) {
  const autoNote = `Outside work: ${task.title} (Auto checkout at 6:00 PM, shift end 5:00 PM)`;
  const actualClockIn = existing?.clock_in?.toISOString().slice(11, 19) || clockIn;
  const worked = hoursWorked(seconds(actualClockIn), 18 * 3600, settings.breakStartTime, settings.breakEndTime);
  if (!existing) return tx.attendance_records.create({ data: {
    employee_id: employeeId, date: day0(date), clock_in: timeOfDay(clockIn), clock_out: timeOfDay('18:00:00'),
    status: 'ontime', late_minutes: 0, hours_worked: worked, notes: autoNote,
  } });
  if (existing.clock_out) return null;
  return tx.attendance_records.update({ where: { id: existing.id }, data: {
    clock_out: timeOfDay('18:00:00'), hours_worked: worked,
    notes: existing.notes ? `${existing.notes}\n${autoNote}` : autoNote,
  } });
}

function todayUpdate(existing: attendance_records, task: Task, clockIn: string, isContinuation: boolean, autoCheckout: boolean, settings: Settings): TodayUpdate {
  const data: TodayUpdate = {};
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
  return data;
}

async function syncToday({ tx, employeeId, date, task, existing, clockIn, isContinuation, autoCheckout, settings }: {
  tx: Transaction; employeeId: string; date: string; task: Task; existing: attendance_records | null;
  clockIn: string; isContinuation: boolean; autoCheckout: boolean; settings: Settings;
}) {
  const todayClockIn = isContinuation ? '08:00:00' : clockIn;
  if (!existing) {
    const worked = autoCheckout ? hoursWorked(seconds(`${todayClockIn.slice(0, 5)}:00`), 18 * 3600, settings.breakStartTime, settings.breakEndTime) : null;
    return tx.attendance_records.create({ data: {
      employee_id: employeeId, date: day0(date), clock_in: timeOfDay(todayClockIn),
      clock_out: autoCheckout ? timeOfDay('18:00:00') : null,
      status: 'ontime', late_minutes: 0, hours_worked: worked,
      notes: autoCheckout ? `Outside work: ${task.title} (Auto checkout at 6:00 PM, shift end 5:00 PM)` : `Outside work: ${task.title} (Outside working)`,
    } });
  }
  const data = todayUpdate(existing, task, todayClockIn, isContinuation, autoCheckout, settings);
  if (!Object.keys(data).length) return null;
  return tx.attendance_records.update({ where: { id: existing.id }, data });
}

async function syncTaskDays({ tx, employeeId, task, byDate, minDate, today, autoCheckout, settings }: {
  tx: Transaction; employeeId: string; task: Task; byDate: Map<string, attendance_records>;
  minDate: string; today: string; autoCheckout: boolean; settings: Settings;
}): Promise<boolean> {
  if (!task.work_checked_in_at) return false;
  const start = zonedParts(task.work_checked_in_at, settings.timezone);
  let date = start.ymd < minDate ? minDate : start.ymd;
  let days = 0;
  let changed = false;
  while (date <= today && days++ < 60) {
    const existing = byDate.get(date) ?? null;
    const clockIn = initialClockIn(date, start);
    const updated = date < today
      ? await syncPastDay(tx, employeeId, date, task, existing, clockIn, settings)
      : await syncToday({ tx, employeeId, date, task, existing, clockIn, isContinuation: start.ymd < today, autoCheckout, settings });
    if (updated) { byDate.set(date, updated); changed = true; }
    date = addDay(date);
  }
  return changed;
}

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
    const lockKey = `outside-work-attendance:${employeeId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    const records = await tx.attendance_records.findMany({
      where: { employee_id: employeeId, date: { gte: day0(minDate), lte: day0(today) } },
      orderBy: { date: 'asc' },
    });
    const byDate = new Map(records.map((record) => [record.date.toISOString().slice(0, 10), record]));
    let changed = false;
    for (const task of tasks) {
      if (await syncTaskDays({ tx, employeeId, task, byDate, minDate, today, autoCheckout: todayParts.minutesOfDay >= 18 * 60, settings })) changed = true;
    }
    return changed;
  }, { timeout: 30000 });
}
