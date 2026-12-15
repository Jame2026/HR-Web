import { prisma } from '../../../config/database.js';

export function serializeRoleAssignments<T extends { role_id: bigint | null }>(assignments: T[]) {
  return assignments.map(({ role_id, ...assignment }) => ({
    ...assignment,
    role_id: role_id === null ? null : role_id.toString(),
  }));
}

export class HireDataService {
  async getHireData(branchId?: string | null) {
    const [interviews, branches, hiringRequests, employees, roleAssignments] = await Promise.all([
      prisma.interviews.findMany({ where: { deleted_at: null, ...(branchId ? { candidates: { job_postings: { branch_id: branchId } } } : {}) }, include: { candidates: { select: { id: true, full_name: true, job_posting_id: true, job_postings: { select: { title: true, department: true, branch_id: true, branches: { select: { id: true, name: true } } } } } }, employees: { select: { id: true, first_name: true, last_name: true, avatar_url: true, role: true, department: true, branch_id: true } } }, orderBy: { scheduled_at: 'desc' } }),
      prisma.branches.findMany({ where: { deleted_at: null, ...(branchId ? { id: branchId } : {}) }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
      prisma.hiring_requests.findMany({ where: { deleted_at: null, ...(branchId ? { branch_id: branchId } : {}) }, include: { branches: { select: { id: true, name: true } } }, orderBy: { created_at: 'desc' } }),
      prisma.employees.findMany({ where: { deleted_at: null, ...(branchId ? { branch_id: branchId } : {}) }, select: { id: true, first_name: true, last_name: true, department: true, role: true, avatar_url: true, branch_id: true, email: true }, orderBy: { first_name: 'asc' } }),
      prisma.user_role_assignments.findMany({ where: { deleted_at: null, ...(branchId ? { app_roles: { branch_id: branchId } } : {}) }, select: { user_id: true, email: true, display_name: true, role_id: true, app_roles: { select: { name: true, is_admin: true, hiring_requests_branch_approve: true, employees_manage: true, leave_approve: true, candidate_approval_ceo_sign: true, candidate_approval_hr_sign: true, candidate_approval_director_sign: true, candidate_approval_chairwoman_sign: true } } } }),
    ]);
    return {
      interviews,
      branches,
      hiringRequests,
      employees,
      roleAssignments: serializeRoleAssignments(roleAssignments),
    };
  }
}
export const hireDataService = new HireDataService();
