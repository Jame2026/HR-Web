const CAMBODIA_TIMEZONE = 'Asia/Phnom_Penh';

const cambodiaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAMBODIA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour12: false,
});

const cambodiaTimeFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAMBODIA_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/**
 * Returns YYYY-MM-DD formatted date in Cambodia Local Time (Asia/Phnom_Penh)
 */
export function getCambodiaDateStr(date: Date = new Date()): string {
  return cambodiaDateFormatter.format(date);
}

/**
 * Returns HH:mm:ss formatted time in Cambodia Local Time (Asia/Phnom_Penh)
 */
export function getCambodiaTimeStr(date: Date = new Date()): string {
  return cambodiaTimeFormatter.format(date);
}

/**
 * Returns { dateStr, timeStr, minutes } in Cambodia Local Time
 */
export function getCambodiaDateTime(date: Date = new Date()): { dateStr: string; timeStr: string; minutes: number } {
  const dateStr = getCambodiaDateStr(date);
  const timeStr = getCambodiaTimeStr(date);
  const [h, m] = timeStr.split(':').map(Number);
  return { dateStr, timeStr, minutes: (h || 0) * 60 + (m || 0) };
}

export function toMinutes(timeVal: string | Date | null | undefined): number {
  if (!timeVal) return 0;
  if (typeof timeVal === 'string') {
    const clean = timeVal.includes('T') ? timeVal.split('T')[1].slice(0, 8) : timeVal.slice(0, 8);
    const [h, m] = clean.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }
  if (timeVal instanceof Date) {
    // If it's a Prisma TIME dummy date (year 1970), UTC hours are the stored clock hours
    if (timeVal.getUTCFullYear() === 1970) {
      return timeVal.getUTCHours() * 60 + timeVal.getUTCMinutes();
    }
    // Otherwise, convert real timestamp to Cambodia local time
    const [h, m] = getCambodiaTimeStr(timeVal).split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }
  return 0;
}

export function formatTimeStr(timeVal: string | Date | null | undefined): string {
  if (!timeVal) return '00:00:00';
  if (typeof timeVal === 'string') {
    if (timeVal.includes('T')) return timeVal.split('T')[1].slice(0, 8);
    return timeVal.slice(0, 8);
  }
  if (timeVal instanceof Date) {
    if (timeVal.getUTCFullYear() === 1970) {
      const h = String(timeVal.getUTCHours()).padStart(2, '0');
      const m = String(timeVal.getUTCMinutes()).padStart(2, '0');
      const s = String(timeVal.getUTCSeconds()).padStart(2, '0');
      return `${h}:${m}:${s}`;
    }
    return getCambodiaTimeStr(timeVal);
  }
  return '00:00:00';
}

export function timeStrToDate(timeStr: string): Date {
  return new Date(`1970-01-01T${timeStr.slice(0, 8)}Z`);
}

