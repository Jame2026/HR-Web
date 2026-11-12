import { prisma } from '../../../config/database.js';

export async function getProfileRelations(id: string) {
    const [employee, reports, employees, assignments, interviews, leaveRequests, payrollRecords] = await Promise.all([
      prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, reports_to: true } }),
      prisma.employees.findMany({ where: { reports_to: id, deleted_at: null }, select: { id: true, first_name: true, last_name: true, role: true } }),
      prisma.employees.findMany({ where: { deleted_at: null }, select: { id: true, first_name: true, last_name: true, kh_name: true, role: true, position: true, department: true, branch_id: true, bu_full_name: true, code_bu: true, phone: true, biometric_user_id: true, employee_code: true, email: true, avatar_url: true, branches: { select: { id: true, name: true } } } }),
      prisma.user_role_assignments.findMany({ where: { deleted_at: null }, select: { id: true, user_id: true, email: true, display_name: true, role_id: true, app_roles: { select: { id: true, name: true, is_admin: true, branch_id: true } } } }),
      prisma.interviews.findMany({ where: { interviewer_id: id, deleted_at: null }, include: { candidates: { select: { full_name: true, job_postings: { select: { title: true } } } } }, orderBy: { scheduled_at: 'desc' } }),
      prisma.leave_requests.findMany({ where: { employee_id: id }, orderBy: { created_at: 'desc' }, take: 5 }),
      prisma.payroll_records.findMany({ where: { employee_id: id }, orderBy: { created_at: 'desc' }, take: 5 }),
    ]);
    if (!employee) return null;
    const manager = employee.reports_to && employee.reports_to !== employee.id
      ? await prisma.employees.findFirst({
        where: { id: employee.reports_to, deleted_at: null },
        select: { id: true, first_name: true, last_name: true, kh_name: true, role: true },
      })
      : null;
    return { manager, reports, allEmployees: employees, assignments, interviews, leaveRequests, payrollRecords };
  }

export async function getApprovalOptions(userId: string, email: string | undefined, userBranchId?: string | null) {
    const assignment = await prisma.user_role_assignments.findFirst({ where: { deleted_at: null, OR: [{ user_id: userId }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : [])] }, include: { app_roles: true }, orderBy: { updated_at: 'desc' } });
    const role = assignment?.app_roles;
    const global = Boolean(role && !role.branch_id && (role.is_admin || role.allowed_modules.includes('*')));
    const branchId = role?.branch_id || userBranchId;
    if (!global && !branchId) return [];
    return prisma.employees.findMany({
      where: { deleted_at: null, ...(global ? {} : { branch_id: branchId }) },
      select: { id: true, first_name: true, last_name: true, full_name: true, role: true, department: true, position: true, avatar_url: true, branch_id: true, site: true, bu_full_name: true },
      orderBy: { first_name: 'asc' },
    });
  }

