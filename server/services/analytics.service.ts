import { prisma } from '../config/database.js';

export class AnalyticsService {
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
