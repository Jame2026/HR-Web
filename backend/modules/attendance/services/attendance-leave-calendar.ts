import { prisma } from '../../../config/database.js';
import {
  expandLeaveDays, isHighlightedStatus, normalizeLeaveStatus, todayInTimeZone,
  type LeaveDay, type LeavePortion, type LeaveRequestLike,
} from '../../leave/leave-calendar.js';
import { loadLeaveTypeCatalog } from '../../leave/leave-type-catalog.js';
import { loadHolidayDates, loadTemplateResolver } from './attendance-leave-roster.js';

export { loadHolidayDates };

// Re-exported so the attendance routes keep one import for everything leave-related.
export { leaveTypeOptions } from '../../leave/leave-type-catalog.js';

export interface LeaveOnRow {
  id: string;
  typeCode: string;
  typeName: string;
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
      status: { in: ['pending', 'approved', 'PENDING', 'APPROVED'] },
    },
    select: {
      id: true, employee_id: true, leave_type: true,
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

    const days: LeaveDay[] = expandLeaveDays(
      like,
      templateForDate(request.employee_id),
      (ymd) => holidayDates.has(ymd),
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
        color: type?.color ?? '#3B82F6',
        status: status === 'approved' ? 'approved' : 'pending',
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

function isoDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'string') return value.slice(0, 10);
  return '';
}
