import { prisma } from '../../../../config/database.js';
import { calculateTurnover } from '../../../employee-relations/services/turnover.js';

const TREND_MONTHS = 12;
const DUE_WINDOW_DAYS = 30;

type Employees = Parameters<typeof calculateTurnover>[0];

function monthPeriod(today: string, monthsAgo: number) {
  const year = Number(today.slice(0, 4));
  const monthIndex = Number(today.slice(5, 7)) - 1 - monthsAgo;
  const start = new Date(Date.UTC(year, monthIndex, 1));
  const monthEnd = new Date(Date.UTC(year, monthIndex + 1, 0));
  // The current month is counted up to today, so future joins and exits are excluded.
  const end = monthsAgo === 0 ? new Date(today) : monthEnd;
  return { month: start.toISOString().slice(0, 7), start, end };
}

/** Monthly headcount movement for one branch, oldest month first. */
export function workforceTrend(employees: Employees, branchId: string, today: string) {
  return Array.from({ length: TREND_MONTHS }, (_, index) => {
    const { month, start, end } = monthPeriod(today, TREND_MONTHS - 1 - index);
    const column = calculateTurnover(employees, [{ id: branchId, name: '' }], start, end, branchId, () => true)
      .find((candidate) => candidate.id === branchId)!;
    const averageHeadcount = (column.opening.length + column.closing.length) / 2;
    return {
      month,
      hires: column.joins.length,
      exits: column.exits.length,
      turnover: averageHeadcount ? Math.round((column.exits.length / averageHeadcount) * 1000) / 10 : 0,
      staff: column.closing,
    };
  });
}

export function teamSizes(staff: { profile?: { department?: string | null } }[]) {
  const sizes = new Map<string, number>();
  for (const { profile } of staff) {
    const name = profile?.department?.trim() || 'Unassigned';
    sizes.set(name, (sizes.get(name) ?? 0) + 1);
  }
  return [...sizes].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

function loadEmployees(branchId: string, trendStart: Date) {
  const appliedSinceTrendStart = { deleted_at: null, application_status: 'applied', effective_date: { gte: trendStart } };
  return prisma.employees.findMany({
    // Staff who transferred out still count in the months they belonged to this branch.
    where: { deleted_at: null, OR: [{ branch_id: branchId }, { employee_movements: { some: appliedSinceTrendStart } }] },
    select: {
      first_name: true, last_name: true, branch_id: true, join_date: true, status: true, department: true,
      employee_exits: { where: { status: 'active' }, orderBy: { last_working_day: 'asc' }, select: { last_working_day: true, exit_type: true } },
      employee_movements: {
        where: appliedSinceTrendStart,
        orderBy: [{ effective_date: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
        select: { effective_date: true, previous_values: true, new_values: true },
      },
    },
  });
}

function loadReminders(branchId: string, today: string) {
  const from = new Date(today);
  const until = new Date(from);
  until.setUTCDate(until.getUTCDate() + DUE_WINDOW_DAYS);
  const dueSoon = { gte: from, lte: until };
  const inBranch = { employees: { branch_id: branchId, deleted_at: null } };
  return Promise.all([
    prisma.job_postings.count({ where: { deleted_at: null, branch_id: branchId, status: 'active' } }),
    prisma.employees.count({
      where: { deleted_at: null, branch_id: branchId, status: 'active', OR: [{ contract_end_date: dueSoon }, { fdc_end_date: dueSoon }] },
    }),
    prisma.leave_requests.count({ where: { deleted_at: null, status: { in: ['pending', 'Pending'] }, ...inBranch } }),
    prisma.expense_records.count({ where: { deleted_at: null, status: 'pending', branch_id: branchId } }),
    prisma.payroll_runs.findFirst({ where: { branch_id: branchId }, orderBy: { created_at: 'desc' }, select: { status: true, period: true } }),
    // Overdue courses stay due until they are completed, cancelled or dropped.
    prisma.training_enrollments.count({
      where: { deleted_at: null, status: { notIn: ['completed', 'cancelled', 'dropped'] }, due_date: { lte: until }, ...inBranch },
    }),
  ]);
}

export async function coreHrSummary(branchId: string, today: string) {
  const trendStart = monthPeriod(today, TREND_MONTHS - 1).start;
  const [employees, [openRoles, renewals, pendingLeave, pendingExpenses, payroll, coursesDue]] = await Promise.all([
    loadEmployees(branchId, trendStart),
    loadReminders(branchId, today),
  ]);
  const trend = workforceTrend(employees, branchId, today);
  const current = trend[trend.length - 1];
  const previous = trend[trend.length - 2];
  return {
    active: { value: current.staff.length, previous: previous.staff.length },
    hires: { value: current.hires, previous: previous.hires },
    exits: { value: current.exits, previous: previous.exits },
    openRoles,
    renewals,
    awaitingReview: pendingLeave + pendingExpenses,
    payroll,
    coursesDue,
    teams: teamSizes(current.staff),
    turnover: trend.map(({ month, turnover }) => ({ month, rate: turnover })),
  };
}
