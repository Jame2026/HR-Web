import { prisma } from '../../../config/database.js';
import {
  expandLeaveDays, isHighlightedStatus, normalizeLeaveStatus, todayInTimeZone,
  type LeaveDay, type LeavePortion, type LeaveRequestLike,
} from '../../leave/leave-calendar.js';
import { loadLeaveTypeCatalog } from '../../leave/leave-type-catalog.js';
import { cleanLeaveReason } from '../../leave/services/leave-text.js';
import { loadHolidayDates, loadTemplateResolver } from './attendance-leave-roster.js';

export { loadHolidayDates };

// Re-exported so the attendance routes keep one import for everything leave-related.
export { leaveTypeOptions } from '../../leave/leave-type-catalog.js';

export interface LeaveOnRow {
  id: string;
  typeCode: string;
  typeName: string;
  reason?: string | null;
  color: string;
  status: 'approved' | 'pending';
  portion: LeavePortion;
}

export interface LeaveIndex {
  get(employeeId: string, date: string): LeaveOnRow | null;
  today(): Array<LeaveOnRow & { employeeId: string; date: string }>;
  entries(): Array<LeaveOnRow & { employeeId: string; date: string }>;
  size(): number;
}

const EMPTY_INDEX: LeaveIndex = {
  get: () => null,
  today: () => [],
  entries: () => [],
  size: () => 0,
};

export interface LoadLeaveIndexOptions {
  employeeIds: string[];
  from: string;
  to: string;
  holidayDates?: Set<string>;
  today?: string;
}

export async function loadLeaveIndex(options: LoadLeaveIndexOptions): Promise<LeaveIndex> {
  const { employeeIds, from, to, holidayDates = new Set<string>() } = options;
  if (!employeeIds.length || !from || !to || to < from) return EMPTY_INDEX;

  const requests = await prisma.leave_requests.findMany({
    where: {
      deleted_at: null,
      employee_id: { in: employeeIds },
      // Overlap, not containment: a request that starts before the window and ends
      // inside it still covers days the caller is looking at.
      start_date: { lte: new Date(`${to}T00:00:00.000Z`) },
      end_date: { gte: new Date(`${from}T00:00:00.000Z`) },
      status: { in: ['pending', 'approved', 'recorded', 'PENDING', 'APPROVED', 'RECORDED'] },
    },
    select: {
      id: true, employee_id: true, leave_type: true, reason: true,
      start_date: true, end_date: true, status: true,
      period: true, start_minute: true, end_minute: true,
    },
  });
  if (!requests.length) return EMPTY_INDEX;

  const [catalog, templateForDate] = await Promise.all([
    loadLeaveTypeCatalog(),
    loadTemplateResolver(employeeIds),
  ]);

  const byKey = new Map<string, LeaveOnRow>();
  for (const request of requests) {
    const status = normalizeLeaveStatus(request.status);
    if (!isHighlightedStatus(request.status)) continue;

    const like: LeaveRequestLike = {
      id: request.id,
      employee_id: request.employee_id,
      leave_type: request.leave_type,
      start_date: request.start_date.toISOString().slice(0, 10),
      end_date: request.end_date.toISOString().slice(0, 10),
      status: request.status,
      period: request.period,
      start_minute: request.start_minute,
      end_minute: request.end_minute,
    };

    // Attendance shows the leave even on a public holiday, so the row can
    // highlight the request instead of hiding it behind the holiday badge.
    const days: LeaveDay[] = expandLeaveDays(
      like,
      templateForDate(request.employee_id),
      (ymd) => holidayDates.has(ymd),
      true,
    );

    const type = catalog.resolve(request.leave_type);
    for (const day of days) {
      const key = `${request.employee_id}_${day.date}`;
      const existing = byKey.get(key);
      // The database refuses overlapping requests, so this only skips a duplicate write.
      const existingIsApproved = existing?.status === 'approved';
      if (existingIsApproved) continue;
      byKey.set(key, {
        id: request.id,
        typeCode: type?.shortCode || fallbackTypeCode(request.leave_type),
        typeName: type?.name || request.leave_type,
        reason: cleanLeaveReason(request.reason),
        color: type?.color ?? '#3B82F6',
        status: status === 'approved' || status === 'recorded' ? 'approved' : 'pending',
        portion: day.portion,
      });
    }
  }

  if (!byKey.size) return EMPTY_INDEX;

  const today = options.today ?? todayInTimeZone();
  const entries = () => [...byKey.entries()].map(([key, leave]) => ({
    employeeId: key.slice(0, key.lastIndexOf('_')),
    date: key.slice(key.lastIndexOf('_') + 1),
    ...leave,
  }));
  return {
    get: (employeeId, date) => byKey.get(`${employeeId}_${date.slice(0, 10)}`) ?? null,
    today: () => entries().filter((entry) => entry.date === today),
    entries,
    size: () => byKey.size,
  };
}

function fallbackTypeCode(value: string): string {
  return (value || 'LV').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'LV';
}

export async function attachLeaveToRecords<T extends { employee_id: string; date: unknown }>(
  records: T[],
  options: { employeeIds: string[]; from?: string; to?: string; branchId?: string | null },
): Promise<{ rows: Array<T & { leave: LeaveOnRow | null }>; index: LeaveIndex }> {
  if (!records.length) return { rows: [], index: EMPTY_INDEX };

  const from = options.from || records.reduce((min, row) => {
    const value = isoDate(row.date);
    return value && (!min || value < min) ? value : min;
  }, '');
  const to = options.to || records.reduce((max, row) => {
    const value = isoDate(row.date);
    return value && (!max || value > max) ? value : max;
  }, '');
  if (!from || !to) return { rows: records.map((row) => ({ ...row, leave: null })), index: EMPTY_INDEX };

  const holidayDates = await loadHolidayDates(from, to, options.branchId ?? null);
  const index = await loadLeaveIndex({
    employeeIds: options.employeeIds.length ? options.employeeIds : records.map((row) => row.employee_id),
    from, to, holidayDates,
  });

  return { rows: records.map((row) => ({ ...row, leave: index.get(row.employee_id, isoDate(row.date)) })), index };
}

export interface OutsideRemarkOnRow {
  workingOutsideReason: string;
}

export const EMPTY_OUTSIDE_REMARK_INDEX: ReadonlyMap<string, OutsideRemarkOnRow> = new Map();

/**
 * The reason typed on the Working Outside session for an attendance day.
 * The outside check-in writes it to the session (title/description), never to
 * `attendance_records.notes` (which only carries the audit trail), so the Time
 * Log detail Remark would read blank without this join. One range query for the
 * whole page, like the leave attach above. Multi-session days hand back the
 * session that actually punched (earliest checked-in timestamp on the day,
 * checked_in checked_out both eligible), because the day's clock_in comes from
 * that session. A session counts for a day when work_date, work_checked_in_at,
 * or work_checked_out_at falls on it (UTC keys, matching how these columns are
 * stored), so auto-created sessions whose work_date stays at the DB default
 * still match via their punch timestamps.
 */
export async function loadOutsideRemarkIndex(options: {
  employeeIds: string[];
  from: string;
  to: string;
}): Promise<ReadonlyMap<string, OutsideRemarkOnRow>> {
  const { employeeIds, from, to } = options;
  if (!employeeIds.length || !from || !to || to < from) return EMPTY_OUTSIDE_REMARK_INDEX;

  const rows = await prisma.working_outside.findMany({
    where: {
      deleted_at: null,
      employee_id: { in: employeeIds },
      OR: [
        { work_date: { gte: new Date(`${from}T00:00:00.000Z`), lte: new Date(`${to}T00:00:00.000Z`) } },
        { work_checked_in_at: { gte: new Date(`${from}T00:00:00.000Z`), lt: new Date(`${to}T23:59:59.999Z`) } },
        { work_checked_out_at: { gte: new Date(`${from}T00:00:00.000Z`), lt: new Date(`${to}T23:59:59.999Z`) } },
      ],
    },
    select: { employee_id: true, title: true, description: true, work_date: true, work_checked_in_at: true, work_checked_out_at: true, created_at: true },
    orderBy: { created_at: 'asc' },
  });
  if (!rows.length) return EMPTY_OUTSIDE_REMARK_INDEX;

  const chosen = new Map<string, { reason: string; punch: number }>();
  for (const row of rows) {
    const reason = outsideSessionReason(row);
    if (!reason) continue;
    const days = new Set<string>();
    for (const value of [row.work_date, row.work_checked_in_at, row.work_checked_out_at]) {
      if (value) {
        const ymd = value.toISOString().slice(0, 10);
        if (ymd >= from && ymd <= to) days.add(ymd);
      }
    }
    const punch = (row.work_checked_in_at ?? row.work_checked_out_at ?? row.created_at)?.getTime() ?? Number.MAX_SAFE_INTEGER;
    for (const day of days) {
      const key = `${row.employee_id}_${day}`;
      const existing = chosen.get(key);
      if (!existing || punch < existing.punch) chosen.set(key, { reason, punch });
    }
  }
  if (!chosen.size) return EMPTY_OUTSIDE_REMARK_INDEX;
  return new Map([...chosen.entries()].map(([key, value]) => [key, { workingOutsideReason: value.reason }]));
}

/**
 * The display reason for one session: the guided check-in/check-out reason
 * lines appended to `description` win (check-out is the last one written);
 * otherwise the auto-created shape (title = reason, description = reason)
 * falls back to description, then title. The legacy approved-task shape
 * (`[Task Type: …]` / `[Start Date: …]` markers) follows the same marker
 * cleanup the missions list uses, so an approved task reads as its
 * description rather than exposing the brackets.
 */
export function outsideSessionReason(session: { title?: string | null; description?: string | null }): string | null {
  const description = session.description?.trim() || '';
  const lines = description.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  let reason: string | null = null;
  for (const line of lines) {
    const match = line.match(/^(?:check-in|checkout) reason\s*:\s*(.+)$/i);
    if (match) reason = match[1].trim();
  }
  if (reason) return reason;
  const body = lines.filter((line) => !/^\[(?:Task Type|Start Date):[^\]]*\]\s*$/i.test(line)).join('\n').trim();
  if (body) return body;
  const title = session.title?.trim() || '';
  return title && title !== 'Working Outside' ? title : null;
}

/**
 * Stamps each attendance row with `workingOutsideReason` from its same-day
 * Working Outside session (see `loadOutsideRemarkIndex`). Rows without one
 * keep `null`, so the detail view falls back to the notes-derived remark exactly
 * as before.
 */
export async function attachOutsideRemarkToRecords<T extends { employee_id: string; date: unknown }>(
  records: T[],
  options: { employeeIds: string[]; from?: string; to?: string },
): Promise<Array<T & { workingOutsideReason: string | null }>> {
  const stamped = records.map((row) => ({ ...row, workingOutsideReason: null as string | null }));
  if (!records.length) return stamped;

  const from = options.from || records.reduce((min, row) => {
    const value = isoDate(row.date);
    return value && (!min || value < min) ? value : min;
  }, '');
  const to = options.to || records.reduce((max, row) => {
    const value = isoDate(row.date);
    return value && (!max || value > max) ? value : max;
  }, '');
  if (!from || !to) return stamped;

  const index = await loadOutsideRemarkIndex({
    employeeIds: options.employeeIds.length ? options.employeeIds : records.map((row) => row.employee_id),
    from, to,
  });
  if (!index.size) return stamped;
  for (const row of stamped) {
    row.workingOutsideReason = index.get(`${row.employee_id}_${isoDate(row.date)}`)?.workingOutsideReason ?? null;
  }
  return stamped;
}

function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'string') return value.slice(0, 10);
  return '';
}
