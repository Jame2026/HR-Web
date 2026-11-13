import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';

const TIME_ZONE = 'Asia/Phnom_Penh';
const INTERVAL_MINUTES = 5;
const html = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function localNow(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).map((part) => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

function addDays(date: string, count: number) {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + count);
  return result.toISOString().slice(0, 10);
}

function ordinal(date: string) { return Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000); }
function dateText(date: Date) { return date.toISOString().slice(0, 10); }
function minutes(value: Date | null | undefined) {
  return value ? value.getUTCHours() * 60 + value.getUTCMinutes() : null;
}
function hhmm(value: number) {
  const hour = Math.floor(((value % 1440) + 1440) % 1440 / 60);
  const minute = ((value % 1440) + 1440) % 60;
  const hour12 = hour % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

type Schedule = {
  key: string; employeeId: string; date: string; name: string;
  start: number; end: number; grace: number; overnight: boolean; checkInRequired: boolean; checkOutRequired: boolean;
};

async function loadBaseData(dateValues: Date[]) {
  const [employees, shifts, settings] = await Promise.all([
    prisma.employees.findMany({ where: { deleted_at: null, status: { in: ['active', 'onboarding'] }, OR: [{ telegram_chat_id: { not: null } }, { telegram_username: { not: null } }] }, select: { id: true, first_name: true, last_name: true, telegram_chat_id: true, branch_id: true, default_work_location_id: true } }),
    prisma.shifts.findMany({ where: { shift_date: { in: dateValues }, deleted_at: null }, select: { id: true, name: true, shift_date: true, start_time: true, end_time: true, late_grace_minutes: true, early_leave_grace_minutes: true, is_overnight: true, must_mark_check_in: true, must_mark_check_out: true } }),
    prisma.system_settings.findMany({ where: { key: { in: ['working_days', 'work_start_time', 'work_end_time', 'saturday_start_time', 'saturday_end_time', 'late_grace_minutes'] } }, select: { key: true, value: true } }),
  ]);
  return { employees, shifts, settings };
}
type BaseData = Awaited<ReturnType<typeof loadBaseData>>;

async function loadDetailData({ employees, shifts }: BaseData, dateValues: Date[]) {
  const empIds = employees.map((row) => row.id);
  const shiftIds = shifts.map((row) => row.id);
  const [assignments, records, leave, branches, locations] = await Promise.all([
    shiftIds.length ? prisma.shift_assignments.findMany({ where: { shift_id: { in: shiftIds }, deleted_at: null, status: 'scheduled' }, select: { id: true, shift_id: true, employee_id: true } }) : [],
    prisma.attendance_records.findMany({ where: { employee_id: { in: empIds }, date: { in: dateValues }, deleted_at: null }, select: { employee_id: true, date: true, clock_in: true, clock_out: true } }),
    prisma.leave_requests.findMany({ where: { employee_id: { in: empIds }, status: 'approved', deleted_at: null, start_date: { lte: dateValues[1] }, end_date: { gte: dateValues[0] } }, select: { employee_id: true, start_date: true, end_date: true } }),
    prisma.branches.findMany({ where: { id: { in: [...new Set(employees.map((e) => e.branch_id).filter((id): id is string => Boolean(id)))] } }, select: { id: true, name: true, work_start_time: true, work_end_time: true, late_grace_minutes: true } }),
    prisma.work_locations.findMany({ where: { id: { in: [...new Set(employees.map((e) => e.default_work_location_id).filter((id): id is string => Boolean(id)))] }, deleted_at: null }, select: { id: true, name: true, work_start_time: true, work_end_time: true, late_grace_minutes: true } }),
  ]);
  return { assignments, records, leave, branches, locations };
}
type DetailData = Awaited<ReturnType<typeof loadDetailData>>;

function assignedSchedules(base: BaseData, details: DetailData, today: string) {
  const employeeById = new Map(base.employees.map((row) => [row.id, row]));
  const shiftById = new Map(base.shifts.map((row) => [row.id, row]));
  const assigned = new Set<string>();
  const schedules: Schedule[] = [];
  for (const assignment of details.assignments) {
    const shift = shiftById.get(assignment.shift_id);
    if (!shift || !employeeById.has(assignment.employee_id)) continue;
    const date = dateText(shift.shift_date);
    const start = minutes(shift.start_time); const end = minutes(shift.end_time);
    if (start === null || end === null) continue;
    const overnight = shift.is_overnight || end <= start;
    if (date !== today && !(overnight && addDays(date, 1) === today)) continue;
    schedules.push({ key: `assignment:${assignment.id}`, employeeId: assignment.employee_id, date, name: shift.name, start, end, grace: Math.max(0, shift.late_grace_minutes ?? 15), overnight, checkInRequired: shift.must_mark_check_in !== false, checkOutRequired: shift.must_mark_check_out !== false });
    assigned.add(assignment.employee_id);
  }
  return { schedules, assigned };
}

function workingDaysFrom(config: Record<string, string>): number[] {
  try {
    const value = JSON.parse(config.working_days || '[]');
    if (Array.isArray(value) && value.length) return value.map(Number);
  } catch { /* use Monday-Saturday default */ }
  return [1, 2, 3, 4, 5, 6];
}

function defaultSchedule(employee: BaseData['employees'][number], branch: DetailData['branches'][number] | undefined, location: DetailData['locations'][number] | undefined, date: string, today: string, config: Record<string, string>, workingDays: number[]): Schedule | null {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (!workingDays.includes(day)) return null;
  const saturday = day === 6;
  const startDate = location?.work_start_time ?? branch?.work_start_time;
  const endDate = location?.work_end_time ?? branch?.work_end_time;
  const start = saturday ? parseClock(config.saturday_start_time || '08:00') : minutes(startDate) ?? parseClock(config.work_start_time || '08:00');
  const end = saturday ? parseClock(config.saturday_end_time || '12:00') : minutes(endDate) ?? parseClock(config.work_end_time || '17:00');
  if (date !== today && end > start) return null;
  return { key: `employee:${employee.id}`, employeeId: employee.id, date, name: location?.name || branch?.name || 'your scheduled work location', start, end, grace: Math.max(0, location?.late_grace_minutes ?? branch?.late_grace_minutes ?? Number(config.late_grace_minutes || 15)), overnight: end <= start, checkInRequired: true, checkOutRequired: true };
}

function defaultSchedules(base: BaseData, details: DetailData, assigned: Set<string>, dates: string[], today: string): Schedule[] {
  const config = Object.fromEntries(base.settings.map((row) => [row.key, row.value || '']));
  const workingDays = workingDaysFrom(config);
  const schedules: Schedule[] = [];
  for (const employee of base.employees) {
    if (assigned.has(employee.id)) continue;
    const branch = details.branches.find((row) => row.id === employee.branch_id);
    const location = details.locations.find((row) => row.id === employee.default_work_location_id);
    for (const date of dates) {
      const schedule = defaultSchedule(employee, branch, location, date, today, config, workingDays);
      if (schedule) schedules.push(schedule);
    }
  }
  return schedules;
}

export class TelegramAttendanceReminderService {
  async sendMessage(chatId: string, text: string, link: string) {
    const token = env.TELEGRAM_BOT_TOKEN || (await prisma.system_settings.findUnique({ where: { key: 'telegram_bot_token' }, select: { value: true } }))?.value?.trim();
    if (!token) throw new Error('Telegram bot token is not configured');
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true,
        reply_markup: { inline_keyboard: [[{ text: 'Open attendance system', url: link }]] } }),
    });
    const result = await response.json().catch(() => null) as { ok?: boolean; description?: string } | null;
    if (!response.ok || !result?.ok) throw new Error(result?.description || `Telegram API returned ${response.status}`);
  }

  private async reminder(sched: Schedule, employee: { first_name: string; last_name: string; telegram_chat_id: string | null }, type: 'check_in' | 'check_out', due: number, nowAbsolute: number) {
    const elapsed = nowAbsolute - due;
    if (elapsed < 0 || elapsed % INTERVAL_MINUTES !== 0) return;
    const tick = due + Math.floor(elapsed / INTERVAL_MINUTES) * INTERVAL_MINUTES;
    const reminderNumber = Math.floor(elapsed / INTERVAL_MINUTES) + 1;
    const tickDate = addDays(sched.date, Math.floor(tick / 1440));
    const tickMinute = ((tick % 1440) + 1440) % 1440;
    const eventKey = `${sched.key}:${sched.employeeId}:${sched.date}:${type}:${tickDate}T${String(Math.floor(tickMinute / 60)).padStart(2, '0')}:${String(tickMinute % 60).padStart(2, '0')}`;
    try {
      await prisma.telegram_reminder_deliveries.create({ data: { event_key: eventKey, employee_id: sched.employeeId, reminder_type: type, scheduled_at: new Date() } });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') return;
      throw error;
    }
    try {
      const person = `${employee.first_name} ${employee.last_name}`.trim();
      const site = html(sched.name || 'your scheduled work location');
      const escapedPerson = html(person || 'there');
      const link = `${env.APP_URL}/self-service?tab=checkin&${type === 'check_in' ? 'quickCheckIn' : 'quickCheckOut'}=1`;
      const text = type === 'check_in'
        ? `🔔 <b>Reminder ${reminderNumber}: Check-In Pending</b>\n\nHi ${escapedPerson},\n\nOur attendance system has detected that you haven't checked in for your scheduled shift at <b>${site}</b>, starting at <b>${hhmm(sched.start)}</b>.\n\nPlease complete your check-in as soon as possible to keep your attendance record accurate.\n\nIf you've already checked in, please disregard this reminder.\n\nThank you!\n<b>HR Attendance Bot</b> 🔔`
        : `🔔 <b>Reminder ${reminderNumber}: Check-Out Pending</b>\n\nHi ${escapedPerson},\n\nOur attendance system has detected that you haven't checked out for your scheduled shift at <b>${site}</b>, ending at <b>${hhmm(sched.end)}</b>.\n\nPlease complete your check-out to ensure your attendance is recorded correctly.\n\nIf you've already checked out, please disregard this reminder.\n\nThank you!\n<b>HR Attendance Bot</b> 🔔`;
      await this.sendMessage(employee.telegram_chat_id!, text, link);
      await prisma.telegram_reminder_deliveries.update({ where: { event_key: eventKey }, data: { status: 'sent' } });
    } catch (error) {
      await prisma.telegram_reminder_deliveries.update({ where: { event_key: eventKey }, data: { status: 'failed', error: String((error as Error)?.message || error).slice(0, 1000) } });
      logger.warn(`[Telegram attendance] Failed ${type} reminder for ${sched.employeeId}: ${(error as Error)?.message || error}`);
    }
  }

  private async sendDueReminders(schedules: Schedule[], base: BaseData, details: DetailData, now: ReturnType<typeof localNow>) {
    const employeeById = new Map(base.employees.map((row) => [row.id, row]));
    const attendance = new Map(details.records.map((row) => [`${row.employee_id}:${dateText(row.date)}`, row]));
    const onLeave = (employeeId: string, date: string) => details.leave.some((row) => row.employee_id === employeeId && date >= dateText(row.start_date) && date <= dateText(row.end_date));
    const nowAbsolute = ordinal(now.date) * 1440 + now.minute;
    for (const sched of schedules) {
      const employee = employeeById.get(sched.employeeId);
      if (!employee?.telegram_chat_id || onLeave(sched.employeeId, sched.date)) continue;
      const record = attendance.get(`${sched.employeeId}:${sched.date}`);
      if (sched.date === now.date && sched.checkInRequired && !record?.clock_in) {
        await this.reminder(sched, employee, 'check_in', ordinal(sched.date) * 1440 + sched.start + sched.grace, nowAbsolute);
      }
      const endAbsolute = ordinal(sched.date) * 1440 + sched.end + (sched.overnight && sched.end <= sched.start ? 1440 : 0) + sched.grace;
      if (sched.checkOutRequired && !record?.clock_out) await this.reminder(sched, employee, 'check_out', endAbsolute, nowAbsolute);
    }
  }

  async run() {
    const enabled = await prisma.system_settings.findUnique({ where: { key: 'telegram_notify_enabled' }, select: { value: true } });
    if (enabled?.value !== 'true') return;
    const now = localNow();
    const dates = [addDays(now.date, -1), now.date];
    const dateValues = dates.map((date) => new Date(`${date}T00:00:00.000Z`));
    const base = await loadBaseData(dateValues);
    if (!base.employees.length) return;
    const details = await loadDetailData(base, dateValues);
    const assigned = assignedSchedules(base, details, now.date);
    const schedules = [...assigned.schedules, ...defaultSchedules(base, details, assigned.assigned, dates, now.date)];
    await this.sendDueReminders(schedules, base, details, now);
  }
}

function parseClock(value: string) {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 8 * 60;
}

export const telegramAttendanceReminderService = new TelegramAttendanceReminderService();
