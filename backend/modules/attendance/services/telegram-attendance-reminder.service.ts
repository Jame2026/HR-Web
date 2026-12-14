import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';
import { resolveTelegramBotToken } from '../../notifications/telegram/services/telegram-bot.service.js';

const TIME_ZONE = 'Asia/Phnom_Penh';
const INTERVAL_MINUTES = 5;
export const REMINDERS_ENABLED_KEY = 'telegram_attendance_reminders_enabled';
export type ReminderType = 'check_in' | 'check_out';
type ReminderEmployee = { first_name: string; last_name: string; telegram_chat_id: string | null };
/** Limits a manual send to one employee and/or one branch. */
export type ReminderScope = { employeeId?: string; branchId?: string };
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

async function loadBaseData(dateValues: Date[], scope: ReminderScope = {}) {
  const [employees, shifts, settings] = await Promise.all([
    prisma.employees.findMany({ where: { deleted_at: null, status: { in: ['active', 'onboarding'] }, OR: [{ telegram_chat_id: { not: null } }, { telegram_username: { not: null } }], ...(scope.employeeId ? { id: scope.employeeId } : {}), ...(scope.branchId ? { branch_id: scope.branchId } : {}) }, select: { id: true, first_name: true, last_name: true, telegram_chat_id: true, branch_id: true, default_work_location_id: true } }),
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
    prisma.leave_requests.findMany({ where: { employee_id: { in: empIds }, status: { in: ['approved', 'recorded'] }, deleted_at: null, start_date: { lte: dateValues[1] }, end_date: { gte: dateValues[0] } }, select: { employee_id: true, start_date: true, end_date: true } }),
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

type LoadedDay = { schedules: Schedule[]; base: BaseData; details: DetailData; now: ReturnType<typeof localNow> };
export type ManualReminderResult = { employeeId: string; name: string; status: 'sent' | 'failed' | 'not_linked' | 'already_sent'; error?: string };

const personName = (employee: ReminderEmployee) => `${employee.first_name} ${employee.last_name}`.trim();
const minuteKey = (date: string, minute: number) => `${date}T${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const checkInDue = (sched: Schedule) => ordinal(sched.date) * 1440 + sched.start + sched.grace;
const checkOutDue = (sched: Schedule) => ordinal(sched.date) * 1440 + sched.end + (sched.overnight && sched.end <= sched.start ? 1440 : 0) + sched.grace;

function reminderText(sched: Schedule, employee: ReminderEmployee, type: ReminderType, heading: string) {
  const site = html(sched.name || 'your scheduled work location');
  const person = html(personName(employee) || 'there');
  return type === 'check_in'
    ? `🔔 <b>${heading}: Check-In Pending</b>\n\nHi ${person},\n\nOur attendance system has detected that you haven't checked in for your scheduled shift at <b>${site}</b>, starting at <b>${hhmm(sched.start)}</b>.\n\nPlease complete your check-in as soon as possible to keep your attendance record accurate.\n\nIf you've already checked in, please disregard this reminder.\n\nThank you!\n<b>HR Attendance Bot</b> 🔔`
    : `🔔 <b>${heading}: Check-Out Pending</b>\n\nHi ${person},\n\nOur attendance system has detected that you haven't checked out for your scheduled shift at <b>${site}</b>, ending at <b>${hhmm(sched.end)}</b>.\n\nPlease complete your check-out to ensure your attendance is recorded correctly.\n\nIf you've already checked out, please disregard this reminder.\n\nThank you!\n<b>HR Attendance Bot</b> 🔔`;
}

/** The reminder switch; when it was never set, it follows the global Telegram alerts switch as before. */
export async function attendanceRemindersEnabled() {
  const rows = await prisma.system_settings.findMany({ where: { key: { in: [REMINDERS_ENABLED_KEY, 'telegram_notify_enabled'] } }, select: { key: true, value: true } });
  const value = (key: string) => rows.find((row) => row.key === key)?.value;
  return (value(REMINDERS_ENABLED_KEY) ?? value('telegram_notify_enabled')) === 'true';
}

export class TelegramAttendanceReminderService {
  async sendMessage(chatId: string, text: string, link: string) {
    const token = await resolveTelegramBotToken();
    if (!token) throw new Error('Telegram bot token is not configured');
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true,
        reply_markup: { inline_keyboard: [[{ text: 'Open attendance system', url: link }]] } }),
    });
    const result = await response.json().catch(() => null) as { ok?: boolean; description?: string } | null;
    if (!response.ok || !result?.ok) throw new Error(result?.description || `Telegram API returned ${response.status}`);
  }

  /** Claims the delivery row (the unique event key blocks duplicates), sends, and records the outcome. */
  private async deliver(eventKey: string, sched: Schedule, employee: ReminderEmployee, type: ReminderType, heading: string): Promise<'sent' | 'already_sent'> {
    try {
      await prisma.telegram_reminder_deliveries.create({ data: { event_key: eventKey, employee_id: sched.employeeId, reminder_type: type, scheduled_at: new Date() } });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') return 'already_sent';
      throw error;
    }
    try {
      const link = `${env.APP_URL}/self-service?tab=checkin&${type === 'check_in' ? 'quickCheckIn' : 'quickCheckOut'}=1`;
      await this.sendMessage(employee.telegram_chat_id!, reminderText(sched, employee, type, heading), link);
      await prisma.telegram_reminder_deliveries.update({ where: { event_key: eventKey }, data: { status: 'sent' } });
      return 'sent';
    } catch (error) {
      const message = String((error as Error)?.message || error).slice(0, 1000);
      await prisma.telegram_reminder_deliveries.update({ where: { event_key: eventKey }, data: { status: 'failed', error: message } });
      logger.warn(`[Telegram attendance] Failed ${type} reminder for ${sched.employeeId}: ${message}`);
      throw new Error(message);
    }
  }

  private async reminder(sched: Schedule, employee: ReminderEmployee, type: ReminderType, due: number, nowAbsolute: number) {
    const elapsed = nowAbsolute - due;
    if (elapsed < 0 || elapsed % INTERVAL_MINUTES !== 0) return;
    const tick = due + Math.floor(elapsed / INTERVAL_MINUTES) * INTERVAL_MINUTES;
    const reminderNumber = Math.floor(elapsed / INTERVAL_MINUTES) + 1;
    const tickDate = addDays(sched.date, Math.floor(tick / 1440));
    const tickMinute = ((tick % 1440) + 1440) % 1440;
    const eventKey = `${sched.key}:${sched.employeeId}:${sched.date}:${type}:${minuteKey(tickDate, tickMinute)}`;
    // Failures are already recorded on the delivery row and logged.
    await this.deliver(eventKey, sched, employee, type, `Reminder ${reminderNumber}`).catch(() => undefined);
  }

  private async loadDay(scope: ReminderScope = {}): Promise<LoadedDay | null> {
    const now = localNow();
    const dates = [addDays(now.date, -1), now.date];
    const dateValues = dates.map((date) => new Date(`${date}T00:00:00.000Z`));
    const base = await loadBaseData(dateValues, scope);
    if (!base.employees.length) return null;
    const details = await loadDetailData(base, dateValues);
    const assigned = assignedSchedules(base, details, now.date);
    return { schedules: [...assigned.schedules, ...defaultSchedules(base, details, assigned.assigned, dates, now.date)], base, details, now };
  }

  /** Schedules where the given punch is still missing, skipping employees on approved leave. */
  private *missingPunches({ schedules, base, details, now }: LoadedDay, type: ReminderType) {
    const employeeById = new Map(base.employees.map((row) => [row.id, row]));
    const attendance = new Map(details.records.map((row) => [`${row.employee_id}:${dateText(row.date)}`, row]));
    const onLeave = (employeeId: string, date: string) => details.leave.some((row) => row.employee_id === employeeId && date >= dateText(row.start_date) && date <= dateText(row.end_date));
    for (const sched of schedules) {
      const employee = employeeById.get(sched.employeeId);
      if (!employee || onLeave(sched.employeeId, sched.date)) continue;
      const record = attendance.get(`${sched.employeeId}:${sched.date}`);
      const missing = type === 'check_in'
        ? sched.date === now.date && sched.checkInRequired && !record?.clock_in
        : sched.checkOutRequired && !record?.clock_out;
      if (missing) yield { sched, employee, due: type === 'check_in' ? checkInDue(sched) : checkOutDue(sched) };
    }
  }

  async run() {
    if (!await attendanceRemindersEnabled()) return;
    const day = await this.loadDay();
    if (!day) return;
    const nowAbsolute = ordinal(day.now.date) * 1440 + day.now.minute;
    for (const type of ['check_in', 'check_out'] as const) {
      for (const { sched, employee, due } of this.missingPunches(day, type)) {
        if (employee.telegram_chat_id) await this.reminder(sched, employee, type, due, nowAbsolute);
      }
    }
  }

  /**
   * Sends one reminder now to each employee in scope whose punch is missing. A bulk send only reaches
   * people whose reminder is already due; naming one employee sends even before the due time.
   * Works while automatic reminders are switched off, because an admin asked for it explicitly.
   */
  async sendNow(type: ReminderType, scope: ReminderScope) {
    const results: ManualReminderResult[] = [];
    const day = await this.loadDay(scope);
    if (!day) return { results };
    const nowAbsolute = ordinal(day.now.date) * 1440 + day.now.minute;
    const reached = new Set<string>();
    for (const { sched, employee, due } of this.missingPunches(day, type)) {
      if (reached.has(sched.employeeId) || (!scope.employeeId && due > nowAbsolute)) continue;
      reached.add(sched.employeeId);
      const name = personName(employee);
      if (!employee.telegram_chat_id) { results.push({ employeeId: sched.employeeId, name, status: 'not_linked' }); continue; }
      // One manual reminder per employee, type and minute, so a double click does not send twice.
      const eventKey = `manual:${type}:${sched.employeeId}:${sched.date}:${minuteKey(day.now.date, day.now.minute)}`;
      try {
        results.push({ employeeId: sched.employeeId, name, status: await this.deliver(eventKey, sched, employee, type, 'Reminder') });
      } catch (error) {
        results.push({ employeeId: sched.employeeId, name, status: 'failed', error: (error as Error).message });
      }
    }
    return { results };
  }

  /** Employees who can be picked for a manual reminder, with whether their Telegram chat is linked. */
  async recipients(branchId?: string) {
    const rows = await prisma.employees.findMany({
      where: { deleted_at: null, status: { in: ['active', 'onboarding'] }, OR: [{ telegram_chat_id: { not: null } }, { telegram_username: { not: null } }], ...(branchId ? { branch_id: branchId } : {}) },
      select: { id: true, first_name: true, last_name: true, telegram_username: true, telegram_chat_id: true },
      orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
    });
    return rows.map((row) => ({ id: row.id, first_name: row.first_name, last_name: row.last_name, telegram_username: row.telegram_username, linked: Boolean(row.telegram_chat_id) }));
  }
}

function parseClock(value: string) {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 8 * 60;
}

export const telegramAttendanceReminderService = new TelegramAttendanceReminderService();
