import { prisma } from '../../../../config/database.js';

type AttendanceReportFilters = {
  branchId?: string | null;
  dateFrom?: string;
  dateTo?: string;
  recordStatus?: 'all' | 'active' | 'deleted';
};

function deletedStatusFilter(status: AttendanceReportFilters['recordStatus']) {
  if (status === 'active') return { deleted_at: null };
  if (status === 'deleted') return { deleted_at: { not: null } };
  return {};
}

export class AnalyticsService {
  async getReportFilters(branchId?: string | null) {
    const departments = await prisma.employees.findMany({
      where: { deleted_at: null, status: 'active', ...(branchId ? { branch_id: branchId } : {}) },
      distinct: ['department'], select: { department: true }, orderBy: { department: 'asc' },
    });
    return { departments: departments.map((row) => row.department).filter((value): value is string => Boolean(value)) };
  }

  async getAttendanceReportRows(filters: AttendanceReportFilters) {
    const { branchId, dateFrom, dateTo, recordStatus = 'all' } = filters;
    const [rows, devices] = await Promise.all([
      prisma.attendance_records.findMany({
        where: {
          ...(branchId ? { employees: { branch_id: branchId } } : {}),
          ...(dateFrom || dateTo ? { date: {
            ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
            ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
          } } : {}),
          ...deletedStatusFilter(recordStatus),
        },
        select: {
          id: true, employee_id: true, date: true, clock_in: true, clock_out: true,
          status: true, late_minutes: true, notes: true, deleted_at: true, deleted_by: true,
          employees: { select: { first_name: true, last_name: true, employee_code: true, division: true, department: true, role: true, branches: { select: { name: true } } } },
          biometric_raw_logs: { select: { device_serial: true } },
        },
        orderBy: [{ date: 'desc' }, { id: 'asc' }],
        take: 10000,
      }),
      prisma.biometric_devices.findMany({
        where: branchId ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : undefined,
        select: { device_serial: true, device_name: true },
      }),
    ]);
    const deviceNames = new Map(devices.map((d) => [d.device_serial, d.device_name || d.device_serial]));
    return rows.map(({ biometric_raw_logs, ...row }) => ({
      ...row,
      date: row.date.toISOString().slice(0, 10),
      clock_in: row.clock_in?.toISOString().slice(11, 19) ?? null,
      clock_out: row.clock_out?.toISOString().slice(11, 19) ?? null,
      deleted_at: row.deleted_at?.toISOString() ?? null,
      devices: Array.from(new Set(biometric_raw_logs.map((log) => deviceNames.get(log.device_serial) || log.device_serial).filter(Boolean))),
    }));
  }

  async getExpenseReportRows(filters: AttendanceReportFilters) {
    const { branchId, dateFrom, dateTo, recordStatus = 'all' } = filters;
    const rows = await prisma.expense_records.findMany({
      where: {
        ...(branchId ? { OR: [{ branch_id: branchId }, { branch_id: null }] } : {}),
        ...(dateFrom || dateTo ? { created_at: {
          ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
          ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
        } } : {}),
        ...deletedStatusFilter(recordStatus),
      },
      select: { id: true, description: true, category: true, amount: true, submitted_by: true, status: true, created_at: true, deleted_at: true, deleted_by: true },
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }], take: 10000,
    });
    return rows.map((row) => ({ ...row, amount: Number(row.amount), created_at: row.created_at.toISOString(), deleted_at: row.deleted_at?.toISOString() ?? null }));
  }

  async getCandidateReportRows(filters: AttendanceReportFilters) {
    const { branchId, dateFrom, dateTo, recordStatus = 'all' } = filters;
    const rows = await prisma.candidates.findMany({
      where: {
        ...(branchId ? { job_postings: { branch_id: branchId } } : {}),
        ...(dateFrom || dateTo ? { applied_at: {
          ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
          ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
        } } : {}),
        ...deletedStatusFilter(recordStatus),
      },
      select: { id: true, full_name: true, stage: true, applied_at: true, deleted_at: true, deleted_by: true, job_postings: { select: { title: true } } },
      orderBy: [{ applied_at: 'desc' }, { id: 'asc' }], take: 10000,
    });
    return rows.map((row) => ({ ...row, applied_at: row.applied_at?.toISOString() ?? null, deleted_at: row.deleted_at?.toISOString() ?? null }));
  }

  async getLeaveReportRows(filters: AttendanceReportFilters) {
    const { branchId, dateFrom, dateTo, recordStatus = 'all' } = filters;
    const rows = await prisma.leave_requests.findMany({
      where: {
        ...(branchId ? { employees: { branch_id: branchId } } : {}),
        ...(dateFrom ? { end_date: { gte: new Date(`${dateFrom}T00:00:00.000Z`) } } : {}),
        ...(dateTo ? { start_date: { lte: new Date(`${dateTo}T00:00:00.000Z`) } } : {}),
        ...deletedStatusFilter(recordStatus),
      },
      select: { id: true, leave_type: true, start_date: true, end_date: true, days: true, status: true, deleted_at: true, deleted_by: true,
        employees: { select: { first_name: true, last_name: true, department: true, branches: { select: { name: true } } } } },
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }], take: 10000,
    });
    return rows.map((row) => ({ ...row, start_date: row.start_date.toISOString().slice(0, 10), end_date: row.end_date.toISOString().slice(0, 10), deleted_at: row.deleted_at?.toISOString() ?? null }));
  }

  async getPayrollReportRows(filters: AttendanceReportFilters) {
    const { branchId, dateFrom, dateTo, recordStatus = 'all' } = filters;
    const monthRange = dateFrom || dateTo ? {
      ...(dateFrom ? { gte: dateFrom.slice(0, 7) } : {}),
      ...(dateTo ? { lte: dateTo.slice(0, 7) } : {}),
    } : undefined;
    const rows = await prisma.payroll_records.findMany({
      where: {
        ...(branchId ? { OR: [{ branch_id: branchId }, { employees: { branch_id: branchId } }] } : {}),
        ...(monthRange ? { month: monthRange } : {}),
        ...deletedStatusFilter(recordStatus),
      },
      select: { id: true, month: true, base_salary: true, bonus: true, deductions: true, net_pay: true, status: true, deleted_at: true, deleted_by: true,
        employees: { select: { first_name: true, last_name: true, department: true, branches: { select: { name: true } } } } },
      orderBy: [{ month: 'desc' }, { id: 'asc' }], take: 10000,
    });
    return rows.map((row) => ({ ...row, base_salary: Number(row.base_salary), bonus: Number(row.bonus), deductions: Number(row.deductions), net_pay: Number(row.net_pay), deleted_at: row.deleted_at?.toISOString() ?? null }));
  }

  async getHeadcountReportRows(filters: AttendanceReportFilters) {
    const { branchId, recordStatus = 'all' } = filters;
    const rows = await prisma.employees.findMany({
      where: {
        ...(branchId ? { branch_id: branchId } : {}),
        ...deletedStatusFilter(recordStatus),
      },
      select: { id: true, department: true, status: true, deleted_at: true, deleted_by: true, branches: { select: { name: true } } },
      orderBy: [{ branch_id: 'asc' }, { department: 'asc' }, { id: 'asc' }], take: 10000,
    });
    return rows.map((row) => ({ ...row, deleted_at: row.deleted_at?.toISOString() ?? null }));
  }

  async getOnboardingReportRows(filters: AttendanceReportFilters) {
    const { branchId, dateFrom, dateTo, recordStatus = 'all' } = filters;
    const rows = await prisma.onboarding_requests.findMany({
      where: {
        ...(branchId ? { employees: { branch_id: branchId } } : {}),
        ...(dateFrom || dateTo ? { created_at: {
          ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
          ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
        } } : {}),
        ...deletedStatusFilter(recordStatus),
      },
      select: { id: true, stage: true, status: true, day_count: true, requested_by: true, created_at: true, deleted_at: true, deleted_by: true,
        employees: { select: { id: true, first_name: true, last_name: true, role: true, department: true, branches: { select: { name: true } } } },
        onboarding_documents: { select: { id: true, status: true } } },
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }], take: 10000,
    });
    return rows.map((row) => ({ ...row, created_at: row.created_at.toISOString(), deleted_at: row.deleted_at?.toISOString() ?? null }));
  }

  async getOnboardingTaskReportRows(filters: AttendanceReportFilters) {
    const { branchId, dateFrom, dateTo, recordStatus = 'all' } = filters;
    const rows = await prisma.onboarding_checklist_tasks.findMany({
      where: {
        onboarding_requests: branchId ? { employees: { branch_id: branchId } } : {},
        ...(dateFrom || dateTo ? { due_date: {
          ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
          ...(dateTo ? { lte: new Date(`${dateTo}T00:00:00.000Z`) } : {}),
        } } : {}),
        ...deletedStatusFilter(recordStatus),
      },
      select: { id: true, task_name: true, description: true, category: true, priority: true, assigned_to: true, assigned_to_role: true, due_date: true,
        completed: true, completed_by: true, completed_at: true, deleted_at: true, deleted_by: true, sort_order: true,
        onboarding_requests: { select: { id: true, stage: true, status: true, employees: { select: { id: true, first_name: true, last_name: true, department: true, branches: { select: { name: true } } } } } } },
      orderBy: [{ sort_order: 'asc' }, { id: 'asc' }], take: 10000,
    });
    return rows.map((row) => ({ ...row, due_date: row.due_date?.toISOString().slice(0, 10) ?? null, completed_at: row.completed_at?.toISOString() ?? null, deleted_at: row.deleted_at?.toISOString() ?? null }));
  }

  async getWorkLogReportRows(filters: AttendanceReportFilters) {
    const { branchId, dateFrom, dateTo, recordStatus = 'all' } = filters;
    const rows = await prisma.work_logs.findMany({
      where: {
        ...(branchId ? { employees: { branch_id: branchId } } : {}),
        ...(dateFrom || dateTo ? { log_date: {
          ...(dateFrom ? { gte: new Date(`${dateFrom}T00:00:00.000Z`) } : {}),
          ...(dateTo ? { lte: new Date(`${dateTo}T00:00:00.000Z`) } : {}),
        } } : {}),
        ...deletedStatusFilter(recordStatus),
      },
      select: { id: true, log_date: true, start_time: true, end_time: true, activity: true, notes: true, deleted_at: true, deleted_by: true,
        employees: { select: { first_name: true, last_name: true, department: true, branches: { select: { name: true } } } } },
      orderBy: [{ log_date: 'desc' }, { id: 'asc' }], take: 10000,
    });
    return rows.map((row) => ({ ...row, log_date: row.log_date.toISOString().slice(0, 10), start_time: row.start_time?.toISOString().slice(11, 19) ?? null, end_time: row.end_time?.toISOString().slice(11, 19) ?? null, deleted_at: row.deleted_at?.toISOString() ?? null }));
  }

  async getBranchAnalytics(branchId: string) {
    const [employees, leaveRequests, payroll, jobs, candidates, offboarding, expenses, assets, tickets, enrollments, plans] = await Promise.all([
      prisma.employees.findMany({
        where: { branch_id: branchId, status: 'active', deleted_at: null },
        select: { id: true, first_name: true, last_name: true, department: true, role: true, status: true, join_date: true },
      }),
      prisma.leave_requests.findMany({
        where: { deleted_at: null, employees: { branch_id: branchId } },
        select: { id: true, employee_id: true, leave_type: true, start_date: true, end_date: true, days: true, status: true },
      }),
      prisma.payroll_records.findMany({
        where: { deleted_at: null, OR: [{ branch_id: branchId }, { employees: { branch_id: branchId } }] },
        select: { employee_id: true, month: true, base_salary: true, bonus: true, deductions: true, net_pay: true, status: true },
      }),
      prisma.job_postings.findMany({
        where: { deleted_at: null, branch_id: branchId },
        select: { id: true, title: true, department: true, status: true, location: true, salary_min: true, salary_max: true },
      }),
      prisma.candidates.findMany({
        where: { deleted_at: null, OR: [{ job_posting_id: null }, { job_postings: { branch_id: branchId } }] },
        select: { id: true, stage: true, applied_at: true, job_posting_id: true, job_postings: { select: { department: true } } },
      }),
      prisma.offboarding_requests.findMany({
        where: { employees: { branch_id: branchId } },
        select: { id: true, employee_id: true, reason: true, status: true, last_day: true },
      }),
      prisma.expense_records.findMany({
        where: { deleted_at: null, OR: [{ branch_id: branchId }, { branch_id: null }] },
        select: { id: true, category: true, amount: true, status: true, date: true, branch_id: true, submitted_by: true },
      }),
      prisma.it_assets.findMany({
        where: { deleted_at: null, OR: [{ branch_id: branchId }, { branch_id: null }] },
        select: { id: true, type: true, status: true, employee_id: true, employees: { select: { branch_id: true } } },
      }),
      prisma.it_tickets.findMany({
        where: { deleted_at: null, OR: [{ branch_id: branchId }, { branch_id: null }] },
        select: { id: true, priority: true, status: true, category: true, created_at: true },
      }),
      prisma.benefit_enrollments.findMany({
        where: { employees: { branch_id: branchId } },
        select: { id: true, employee_id: true, plan_id: true, status: true },
      }),
      prisma.benefit_plans.findMany({
        where: { OR: [{ branch_id: branchId }, { branch_id: null }] },
        select: { id: true, name: true, type: true },
      }),
    ]);

    const jobIds = new Set(jobs.map((job) => job.id));
    return {
      employees,
      leaveRequests,
      payroll: payroll.map((record) => ({ ...record, base_salary: Number(record.base_salary), bonus: Number(record.bonus), deductions: Number(record.deductions), net_pay: Number(record.net_pay) })),
      jobs: jobs.map((job) => ({ ...job, department: job.department || 'Unassigned', salary_min: job.salary_min == null ? undefined : Number(job.salary_min), salary_max: job.salary_max == null ? undefined : Number(job.salary_max) })),
      candidates: candidates
        .filter((candidate) => !candidate.job_posting_id || jobIds.has(candidate.job_posting_id))
        .map((candidate) => ({ id: candidate.id, stage: candidate.stage, applied_at: candidate.applied_at, job_posting_id: candidate.job_posting_id, department: candidate.job_postings?.department || 'Unassigned' })),
      offboarding,
      expenses: expenses.map((record) => ({ ...record, amount: Number(record.amount) })),
      itAssets: assets.filter((asset) => !asset.employee_id || asset.employees?.branch_id === branchId).map(({ employees: _employee, ...asset }) => ({ ...asset, assigned_to: asset.employee_id })),
      itTickets: tickets,
      benefitEnrollments: enrollments,
      benefitPlans: plans,
    };
  }
}

export const analyticsService = new AnalyticsService();
