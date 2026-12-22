import { hhmm, shiftExtra, time12To24, type ShiftRow } from './web-attendance-rules.js';
import type { Tx } from './schedule-template-conflicts.js';

const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const LONG_DAY_KEYS: Record<(typeof WEEKDAY_KEYS)[number], string> = {
  mon: 'monday',
  tue: 'tuesday',
  wed: 'wednesday',
  thu: 'thursday',
  fri: 'friday',
  sat: 'saturday',
  sun: 'sunday',
};

export interface ScheduleTemplateShiftSource {
  id?: string;
  title?: string | null;
  status?: string | null;
  days?: unknown;
  monday?: string | null;
  tuesday?: string | null;
  wednesday?: string | null;
  thursday?: string | null;
  friday?: string | null;
  saturday?: string | null;
  sunday?: string | null;
}

export interface MatchedShiftRow {
  id: string;
  name: string;
  code: string | null;
  notes: string | null;
  start_time: Date | null;
  end_time: Date | null;
  shift_date: Date | null;
}

function asDayRecord(template: ScheduleTemplateShiftSource): Record<string, string | undefined> {
  const fromJson = template.days && typeof template.days === 'object' && !Array.isArray(template.days)
    ? (template.days as Record<string, unknown>)
    : null;
  const result: Record<string, string | undefined> = {};
  for (const key of WEEKDAY_KEYS) {
    const raw = fromJson?.[key] ?? (template as Record<string, unknown>)[LONG_DAY_KEYS[key]];
    result[key] = typeof raw === 'string' ? raw : undefined;
  }
  return result;
}

/** First non-OFF shift code/name/id across the template's week (Mon -> Sun). */
export function pickPrimaryTemplateShiftCode(template: ScheduleTemplateShiftSource | null | undefined): string | null {
  if (!template) return null;
  const days = asDayRecord(template);
  for (const key of WEEKDAY_KEYS) {
    const val = (days[key] ?? '').trim();
    if (val && val.toUpperCase() !== 'OFF') return val;
  }
  return null;
}

function normalizeLabel(value: string): string {
  return value.toLowerCase().replace(/[\s\-–—]+/g, '');
}

function to12HourLabel(hhmm24: string): string {
  const [hStr, mStr] = hhmm24.split(':');
  const h = Number.parseInt(hStr, 10);
  if (Number.isNaN(h)) return hhmm24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr || '00'} ${period}`;
}

export function parseShiftTimeRange(raw: string): { start: string; end: string } | null {
  const trimmed = raw.trim();
  if (/^\d{4}$/.test(trimmed)) {
    const sH = Number.parseInt(trimmed.slice(0, 2), 10);
    let eH = Number.parseInt(trimmed.slice(2, 4), 10);
    if (eH <= 12 && eH < sH) eH += 12;
    return {
      start: `${String(sH).padStart(2, '0')}:00`,
      end: `${String(eH).padStart(2, '0')}:00`,
    };
  }
  const parts = trimmed.split(/\s*[-–—]\s*/);
  if (parts.length !== 2) return null;
  const endRaw = parts[1].trim();
  const endPeriod = /\b(AM|PM)\b/i.exec(endRaw)?.[1] ?? /([ap]m)$/i.exec(endRaw)?.[1] ?? '';
  let startRaw = parts[0].trim();
  if (!/(am|pm)/i.test(startRaw) && endPeriod) {
    const sH = Number.parseInt(startRaw.split(':')[0], 10);
    const eH = Number.parseInt(endRaw.split(':')[0], 10);
    const inferred = endPeriod.toUpperCase() === 'PM' && !Number.isNaN(sH) && !Number.isNaN(eH) && sH >= eH && sH < 12
      ? 'AM'
      : endPeriod.toUpperCase();
    startRaw = `${startRaw} ${inferred}`;
  }
  const start = time12To24(startRaw.replace(/([ap]m)$/i, ' $1'));
  const end = time12To24(endRaw.replace(/([ap]m)$/i, ' $1'));
  return start && end ? { start, end } : null;
}

/** Human-friendly shift label derived directly from a schedule template. */
export function buildTemplateFallbackShift(template: ScheduleTemplateShiftSource | null | undefined) {
  if (!template) return null;
  const code = pickPrimaryTemplateShiftCode(template);
  const parsed = code ? parseShiftTimeRange(code) : null;
  const name = parsed
    ? `${to12HourLabel(parsed.start)} - ${to12HourLabel(parsed.end)}`
    : code || template.title || null;
  if (!name) return null;
  return {
    id: template.id ?? '',
    name,
    start_time: parsed ? `${parsed.start}:00` : null,
    end_time: parsed ? `${parsed.end}:00` : null,
    shift_date: null as Date | null,
  };
}

/** Resolves a schedule template's primary shift against active rows in `shifts`. */
export async function resolveShiftForTemplate(
  tx: Tx,
  template: ScheduleTemplateShiftSource | null | undefined,
): Promise<MatchedShiftRow | null> {
  const code = pickPrimaryTemplateShiftCode(template);
  if (!code) return null;
  const shifts = await tx.shifts.findMany({
    where: { deleted_at: null },
    select: { id: true, name: true, code: true, notes: true, start_time: true, end_time: true, shift_date: true },
  });
  const lower = code.toLowerCase();
  const exact = shifts.find((s) =>
    s.id === code
    || s.code?.trim().toLowerCase() === lower
    || s.name.trim().toLowerCase() === lower
    || shiftExtra(s as unknown as ShiftRow).code?.trim().toLowerCase() === lower,
  );
  if (exact) return exact;

  const normalized = normalizeLabel(code);
  const byLabel = shifts.find((s) => normalizeLabel(s.name) === normalized);
  if (byLabel) return byLabel;

  const parsed = parseShiftTimeRange(code);
  if (!parsed) return null;
  return shifts.find((s) => hhmm(s.start_time) === parsed.start && hhmm(s.end_time) === parsed.end) ?? null;
}

/** Ensures we have day definitions for a template (loads the DB row if needed). */
export async function loadTemplateShiftSource(
  tx: Tx,
  template: ScheduleTemplateShiftSource | null | undefined,
): Promise<ScheduleTemplateShiftSource | null> {
  if (!template) return null;
  const hasDays = Boolean(
    (template.days && typeof template.days === 'object' && !Array.isArray(template.days) && Object.keys(template.days as Record<string, unknown>).length > 0)
    || template.monday
    || template.tuesday
    || template.wednesday
    || template.thursday
    || template.friday
    || template.saturday
    || template.sunday,
  );
  if (hasDays) return template;
  if (!template.id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(template.id)) {
    return template;
  }
  return tx.schedule_templates.findFirst({
    where: { id: template.id, deleted_at: null },
    select: { id: true, title: true, status: true, days: true, monday: true, tuesday: true, wednesday: true, thursday: true, friday: true, saturday: true, sunday: true },
  });
}

/** Keeps an employee's active `shift_assignments` row aligned with their assigned schedule template. */
export async function syncEmployeeShiftFromTemplate(
  tx: Tx,
  employeeId: string,
  template: ScheduleTemplateShiftSource | null | undefined,
): Promise<{ shift_id: string | null }> {
  const matched = await resolveShiftForTemplate(tx, template);
  await tx.shift_assignments.updateMany({
    where: { employee_id: employeeId, deleted_at: null },
    data: { deleted_at: new Date() },
  });
  if (!matched) return { shift_id: null };
  await tx.shift_assignments.create({
    data: { employee_id: employeeId, shift_id: matched.id, status: 'scheduled' },
  });
  return { shift_id: matched.id };
}
