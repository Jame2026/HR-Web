
export type LeavePortion = 'FULL' | 'AM' | 'PM';

export type LeaveRequestStatus = 'pending' | 'approved' | 'recorded' | 'rejected' | 'cancelled';

export interface LeaveRequestLike {
  id: string;
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  status: string;
  period?: string | null;
  start_minute?: number | null;
  end_minute?: number | null;
}

export interface LeaveDay {
  date: string;
  portion: LeavePortion;
  /** Which half of the day was worked, so late/early rules only apply there. */
  worksMorning: boolean;
  worksAfternoon: boolean;
}

const MINUTES_PER_DAY = 1440;
const NOON = 12 * 60;

export function weekdayOf(ymd: string): number {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
}

export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  const next = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  return next.toISOString().slice(0, 10);
}

export function dateRange(start: string, end: string, limit = 400): string[] {
  const from = start.slice(0, 10);
  const to = end.slice(0, 10);
  if (!from || !to || to < from) return [];
  const dates: string[] = [];
  let cursor = from;
  while (cursor <= to && dates.length < limit) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}
export function normalizeLeaveStatus(status: string | null | undefined): LeaveRequestStatus | null {
  const value = (status || '').trim().toLowerCase();
  if (value === 'approved' || value === 'approved_hr' || value === 'hr_approved') return 'approved';
  if (value === 'recorded') return 'recorded';
  if (value === 'pending' || value === 'awaiting' || value === 'in_review') return 'pending';
  if (value === 'rejected' || value === 'declined') return 'rejected';
  if (value === 'cancelled' || value === 'canceled') return 'cancelled';
  return null;
}
export function isHighlightedStatus(status: string | null | undefined): boolean {
  const normalized = normalizeLeaveStatus(status);
  return normalized === 'approved' || normalized === 'recorded' || normalized === 'pending';
}

export function portionFor(request: Pick<LeaveRequestLike, 'period' | 'start_minute' | 'end_minute'>): LeavePortion {
  if (request.period !== 'half' && request.period !== 'hourly') return 'FULL';
  const start = request.start_minute;
  const end = request.end_minute;
  if (end !== undefined && end !== null && end <= NOON) return 'AM';
  if (start !== undefined && start !== null && start >= NOON && start < MINUTES_PER_DAY) return 'PM';
  if (start !== undefined && start !== null && start < NOON) return 'AM';
  return 'PM';
}

export function workingHalves(weekday: number, templateValue?: string | null): { morning: boolean; afternoon: boolean } {
  const off = { morning: false, afternoon: false };
  const scheduled = (templateValue || '').trim();
  if (scheduled) {
    if (scheduled.toUpperCase() === 'OFF') return off;

    return weekday === 6 ? { morning: true, afternoon: false } : { morning: true, afternoon: true };
  }
  if (weekday === 0) return off;
  if (weekday === 6) return { morning: true, afternoon: false };
  return { morning: true, afternoon: true };
}

function leaveDayEntry(
  date: string,
  request: LeaveRequestLike,
  portion: LeavePortion,
  halves: { morning: boolean; afternoon: boolean },
  isHoliday: (ymd: string) => boolean,
  includeHolidays: boolean,
): LeaveDay | null {
  const holiday = isHoliday(date);
  if (holiday && !includeHolidays) return null;
  const dayHalves = holiday ? { morning: true, afternoon: true } : halves;
  if (!dayHalves.morning && !dayHalves.afternoon) return null;

  if (portion === 'FULL') {
    return { date, portion: 'FULL', worksMorning: dayHalves.morning, worksAfternoon: dayHalves.afternoon };
  }
  if (date !== request.start_date.slice(0, 10)) return null;
  const coversMorning = portion === 'AM' ? dayHalves.morning : false;
  const coversAfternoon = portion === 'PM' ? dayHalves.afternoon : false;
  if (!coversMorning && !coversAfternoon) return null;
  return {
    date,
    portion,
    worksMorning: coversMorning ? false : dayHalves.morning,
    worksAfternoon: coversAfternoon ? false : dayHalves.afternoon,
  };
}

export function expandLeaveDays(
  request: LeaveRequestLike,
  templateForDate: (ymd: string) => string | null = () => null,
  holidayDates: (ymd: string) => boolean = () => false,
  includeHolidays = false,
): LeaveDay[] {
  if (!isHighlightedStatus(request.status)) return [];
  const portion = portionFor(request);
  const days: LeaveDay[] = [];

  for (const date of dateRange(request.start_date, request.end_date)) {
    const halves = workingHalves(weekdayOf(date), templateForDate(date));
    const day = leaveDayEntry(date, request, portion, halves, holidayDates, includeHolidays);
    if (day) days.push(day);
  }

  return days;
}

export function countLeaveDays(
  request: LeaveRequestLike,
  templateForDate: (ymd: string) => string | null = () => null,
  holidayDates: (ymd: string) => boolean = () => false,
): number {
  return expandLeaveDays(request, templateForDate, holidayDates).reduce((total, day) => {
    if (day.portion === 'FULL') return total + ((day.worksMorning ? 0.5 : 0) + (day.worksAfternoon ? 0.5 : 0));
    return total + 0.5;
  }, 0);
}

/** Today's date in the company timezone, not the server's. */
export function todayInTimeZone(timeZone = 'Asia/Phnom_Penh', now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}
