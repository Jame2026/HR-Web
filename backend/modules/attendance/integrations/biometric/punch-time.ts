import type { RawPunchRecord } from '../../types/biometric.types.js';

/** A terminal sends local Cambodia time without a zone; anything with a zone is converted to it. */
export function punchLocalTime(timestamp: RawPunchRecord['timestamp']): { dateStr: string; timeStr: string; punchDate: Date } | null {
  let dateStr: string;
  let timeStr: string;
  if (typeof timestamp === 'string' && timestamp.includes(' ') && !timestamp.includes('T') && !timestamp.includes('+') && !timestamp.endsWith('Z')) {
    const [date, time] = timestamp.trim().split(/\s+/);
    dateStr = date;
    timeStr = time ? time.slice(0, 8) : '00:00:00';
  } else {
    const parsed = new Date(timestamp);
    if (Number.isNaN(parsed.getTime())) return null;
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    });
    const parts: Record<string, string> = {};
    formatter.formatToParts(parsed).forEach((part) => { parts[part.type] = part.value; });
    dateStr = `${parts.year}-${parts.month}-${parts.day}`;
    timeStr = `${parts.hour}:${parts.minute}:${parts.second}`;
  }
  if (!dateStr || !timeStr) return null;
  return { dateStr, timeStr, punchDate: new Date(`${dateStr}T${timeStr}+07:00`) };
}
