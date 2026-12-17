import type { Prisma } from '@prisma/client';
import { ValidationError } from '../../../utils/http-error.js';
import { roundDays, toDateOnly } from '../services/annual-leave-carry-forward.js';
import { matchesLeaveType } from './leave-balance-math.js';

const COUNTED_STATUSES = ['approved', 'recorded', 'pending', 'Approved', 'Recorded', 'Pending'];
const MILLISECONDS_PER_DAY = 86_400_000;

interface LeaveSpan {
  start_date: Date | string;
  end_date: Date | string;
  days: number;
}

interface CalendarMonth {
  firstDay: string;
  lastDay: string;
  label: string;
}

export interface MonthlyRequestCapInput {
  employeeId: string;
  type: { code: string; name: string };
  slug: string | null;
  rate: number;
  startDate: string;
  endDate: string;
  days: number;
  cap: number;
  excludeLeaveId?: string;
}

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / MILLISECONDS_PER_DAY);
}

export function leaveDaysInsideRange(request: LeaveSpan, fromIso: string, toIso: string): number {
  const startDate = toDateOnly(request.start_date);
  const endDate = toDateOnly(request.end_date);
  const total = Number(request.days);
  if (!startDate || !endDate || !Number.isFinite(total) || total <= 0) return 0;
  const from = startDate > fromIso ? startDate : fromIso;
  const to = endDate < toIso ? endDate : toIso;
  if (from > to) return 0;
  const spanDays = daysBetween(startDate, endDate) + 1;
  if (spanDays <= 0) return 0;
  const insideDays = daysBetween(from, to) + 1;
  return insideDays >= spanDays ? roundDays(total) : roundDays((total * insideDays) / spanDays);
}

function calendarMonthsBetween(startIso: string, endIso: string): CalendarMonth[] {
  const months: CalendarMonth[] = [];
  let year = Number(startIso.slice(0, 4));
  let month = Number(startIso.slice(5, 7));
  const lastKey = endIso.slice(0, 7);
  for (;;) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    months.push({ firstDay: `${key}-01`, lastDay: `${key}-${String(lastDayOfMonth).padStart(2, '0')}`, label: key });
    if (key >= lastKey) return months;
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
}

export async function assertMonthlyRequestCap(tx: Prisma.TransactionClient, input: MonthlyRequestCapInput): Promise<void> {
  if (input.cap <= 0) return;
  const startIso = input.startDate.slice(0, 10);
  const endIso = input.endDate.slice(0, 10);
  const months = calendarMonthsBetween(startIso, endIso);
  const existing = await tx.leave_requests.findMany({
    where: {
      employee_id: input.employeeId,
      deleted_at: null,
      status: { in: COUNTED_STATUSES },
      start_date: { lte: new Date(`${months[months.length - 1].lastDay}T00:00:00.000Z`) },
      end_date: { gte: new Date(`${months[0].firstDay}T00:00:00.000Z`) },
      ...(input.excludeLeaveId ? { id: { not: input.excludeLeaveId } } : {}),
    },
    select: { leave_type: true, start_date: true, end_date: true, days: true },
  });
  const sameType = existing.filter((row) => row.leave_type !== null && matchesLeaveType(row.leave_type, input.type, input.slug));
  const requested: LeaveSpan = { start_date: startIso, end_date: endIso, days: input.days };

  for (const month of months) {
    const alreadyTaken = roundDays(sameType.reduce(
      (sum, row) => sum + leaveDaysInsideRange({ ...row, days: Number(row.days) }, month.firstDay, month.lastDay) * input.rate,
      0,
    ));
    const requestedThisMonth = roundDays(leaveDaysInsideRange(requested, month.firstDay, month.lastDay) * input.rate);
    if (requestedThisMonth > 0 && alreadyTaken + requestedThisMonth > input.cap) {
      throw new ValidationError(
        `${input.type.name} is limited to ${input.cap} day(s) per month: ${month.label} already has ${alreadyTaken} day(s), this request adds ${requestedThisMonth} day(s)`,
      );
    }
  }
}
