import { prisma } from '../../config/database.js';
import { tokenService } from '../../modules/auth/services/token.service.js';
import { analyticsService } from '../../modules/dashboard-analytics/analytics/services/analytics.service.js';
import { candidateService } from '../../modules/recruitment/services/candidate.service.js';
import { leaveService } from '../../modules/leave/services/leave.service.js';
import bcrypt from 'bcryptjs';
import type { E2EContext } from './context.js';

export async function runScenarios01(context: E2EContext) {
  const { step, baseUrl, authHeaders, adminAssignment, adminUserId, adminEmail, adminToken } = context;


    await step('Leave', 'applyLeave resolves persisted leave type and rejects overlapping requests atomically', async () => {
      const employee = await prisma.employees.findFirst({ where: { deleted_at: null }, select: { id: true } });
      const leaveTypes = await prisma.leave_types.findMany({ where: { is_active: true }, select: { id: true, name: true, code: true } });
      const leaveType = leaveTypes.find((type) => {
        const name = type.name.trim().toLowerCase(); const code = type.code.trim().toLowerCase();
        const isAnnual = ['annual', 'annual leave', 'al'].includes(name) || ['annual', 'al'].includes(code);
        return !isAnnual;
      });
      if (!employee || !leaveType) throw new Error('An active employee and non-annual leave type are required for the rounding check');
      const start = new Date();
      start.setUTCFullYear(start.getUTCFullYear() + 2, 0, 15);
      const date = start.toISOString().slice(0, 10);
      let leaveId: string | null = null;
      try {
        const created = await leaveService.applyLeave(employee.id, { leaveTypeId: leaveType.id, startDate: date, endDate: date, days: 1.2, reason: 'E2E leave service check' });
        leaveId = created.id;
        const persisted = await prisma.leave_requests.findUnique({ where: { id: created.id }, select: { leave_type: true, days: true, status: true } });
        if (!persisted || persisted.days !== 1 || !persisted.leave_type || persisted.status !== 'pending') throw new Error('Leave request did not persist the resolved type, rounded days, and pending status');
        let rejected = false;
        try {
          await leaveService.applyLeave(employee.id, { leaveTypeId: leaveType.id, startDate: date, endDate: date, days: 1, reason: 'E2E overlap check' });
        } catch (error) { rejected = error instanceof Error && error.message.includes('already have a pending or approved leave'); }
        if (!rejected) throw new Error('Overlapping pending leave request was not rejected');
      } finally {
        if (leaveId) await prisma.leave_requests.deleteMany({ where: { id: leaveId } });
      }
    });

    await step('Reports', 'headcount report honors active/deleted and branch filters in Prisma', async () => {
      const branch = await prisma.branches.findFirst({ select: { id: true } });
      if (!branch) throw new Error('A branch is required for the report filter check');
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let employeeId: string | null = null;
      try {
        const employee = await prisma.employees.create({ data: {
          first_name: 'E2E', last_name: `Headcount ${suffix}`, email: `e2e_headcount_${suffix}@example.test`, branch_id: branch.id,
        } });
        employeeId = employee.id;
        await prisma.employees.update({ where: { id: employee.id }, data: { deleted_at: new Date(), deleted_by: 'e2e' } });
        const filters = { branchId: branch.id, recordStatus: 'deleted' as const };
        const deleted = await analyticsService.getHeadcountReportRows(filters);
        if (!deleted.some((row) => row.id === employee.id)) throw new Error('Deleted headcount filter omitted the soft-deleted employee');
        const active = await analyticsService.getHeadcountReportRows({ branchId: branch.id, recordStatus: 'active' });
        if (active.some((row) => row.id === employee.id)) throw new Error('Active headcount filter included the soft-deleted employee');
      } finally {
        if (employeeId) await prisma.employees.deleteMany({ where: { id: employeeId } });
      }
    });

    await step('Hiring', 'candidate profile update rejects recruiter assignment from a different job branch', async () => {
      const branches = await prisma.branches.findMany({ select: { id: true }, take: 2, orderBy: { id: 'asc' } });
      if (branches.length < 2) throw new Error('Two branches are required for the recruiter-scope check');
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let jobId: string | null = null;
      let recruiterId: string | null = null;
      let candidateId: string | null = null;
      try {
        const job = await prisma.job_postings.create({ data: { title: `E2E Hiring ${suffix}`, branch_id: branches[0].id, status: 'active' } });
        jobId = job.id;
        const recruiter = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Recruiter', email: `e2e_recruiter_${suffix}@example.test`, branch_id: branches[1].id } });
        recruiterId = recruiter.id;
        const candidate = await prisma.candidates.create({ data: { full_name: `E2E Candidate ${suffix}`, email: `e2e_candidate_${suffix}@example.test`, candidate_code: `E2E_HIRE_${suffix}`, job_posting_id: job.id } });
        candidateId = candidate.id;
        let rejected = false;
        try {
          await candidateService.updateCandidateProfile(candidate.id, { id: candidate.id, deleted_at: null }, { assigned_recruiter_id: recruiter.id }, { name: 'E2E', role: 'Admin' });
        } catch (error) {
          rejected = error instanceof Error && error.message.includes('Recruiter must belong to the job branch');
        }
        if (!rejected) throw new Error('Cross-branch recruiter assignment was not rejected');
        const unchanged = await prisma.candidates.findUnique({ where: { id: candidate.id }, select: { assigned_recruiter_id: true } });
        if (unchanged?.assigned_recruiter_id) throw new Error('Candidate recruiter assignment changed despite rejection');
      } finally {
        if (candidateId) await prisma.audit_logs.deleteMany({ where: { entity_id: candidateId } });
        if (candidateId) await prisma.candidates.deleteMany({ where: { id: candidateId } });
        if (jobId) await prisma.job_postings.deleteMany({ where: { id: jobId } });
        if (recruiterId) await prisma.employees.deleteMany({ where: { id: recruiterId } });
      }
    });

    await step('Branches', 'branch-scoped users cannot change a work location in another branch', async () => {
      const branchRows = await prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true }, take: 2, orderBy: { id: 'asc' } });
      if (branchRows.length < 2) throw new Error('Two branches are required for work-location scope verification');
      const scopedUser = await prisma.user_role_assignments.findFirst({ where: { deleted_at: null, user_id: { not: null } }, select: { id: true, user_id: true, email: true, role_id: true } });
      if (!scopedUser?.user_id) throw new Error('A user assignment is required for work-location scope verification');
      let scopedRoleId: bigint | null = null;
      let locationId: string | null = null;
      let sessionId: string | null = null;
      let roleChanged = false;
      try {
        const scopedRole = await prisma.app_roles.create({ data: { name: `E2E branch scope ${Date.now()}`, branch_id: branchRows[1].id, allowed_modules: ['branches'], is_admin: false } });
        scopedRoleId = scopedRole.id;
        await prisma.user_role_assignments.update({ where: { id: scopedUser.id }, data: { role_id: scopedRole.id, updated_at: new Date() } });
        roleChanged = true;
        const location = await prisma.work_locations.create({ data: { name: `E2E scoped location ${Date.now()}`, branch_id: branchRows[0].id } });
        locationId = location.id;
        const session = await tokenService.createSession({ id: scopedUser.user_id, email: scopedUser.email }, 'E2E-Branch-Location-Scope', '127.0.0.1');
        sessionId = session.sessionId;
        const response = await fetch(`${baseUrl}/api/v1/reference/work-locations/${location.id}/default`, {
          method: 'PATCH', headers: { ...authHeaders, Authorization: `Bearer ${session.accessToken}` },
        });
        if (response.status !== 403) throw new Error(`Cross-branch location update should return 403; got ${response.status}`);
        const unchanged = await prisma.work_locations.findUnique({ where: { id: location.id }, select: { is_default: true } });
        if (unchanged?.is_default) throw new Error('Cross-branch location was mutated despite denial');
      } finally {
        if (roleChanged) await prisma.user_role_assignments.update({ where: { id: scopedUser.id }, data: { role_id: scopedUser.role_id, updated_at: new Date() } });
        if (sessionId) await prisma.user_sessions.deleteMany({ where: { id: sessionId } });
        if (locationId) await prisma.work_locations.deleteMany({ where: { id: locationId } });
        if (scopedRoleId) await prisma.app_roles.deleteMany({ where: { id: scopedRoleId } });
      }
    });

    await step('Employee Management', 'self-submitted complaint cannot be assigned to another branch', async () => {
      const branchRows = await prisma.branches.findMany({ where: { deleted_at: null }, select: { id: true }, take: 2, orderBy: { id: 'asc' } });
      if (branchRows.length < 2) throw new Error('Two branches are required for complaint branch-scope verification');
      const account = await prisma.user_role_assignments.findFirst({ where: { deleted_at: null, user_id: { not: null } }, select: { id: true, user_id: true, email: true, role_id: true } });
      if (!account?.user_id) throw new Error('A user assignment is required for complaint branch-scope verification');
      const existingEmployee = await prisma.employees.findFirst({ where: { email: { equals: account.email, mode: 'insensitive' }, deleted_at: null }, select: { id: true, branch_id: true } });
      let employeeId = existingEmployee?.id;
      const homeBranchId = existingEmployee?.branch_id || branchRows[0].id;
      const foreignBranchId = branchRows.find((row) => row.id !== homeBranchId)?.id;
      if (!foreignBranchId) throw new Error('A foreign branch is required for complaint branch-scope verification');
      let createdEmployeeId: string | null = null;
      let roleId: bigint | null = null;
      let sessionId: string | null = null;
      let roleChanged = false;
      try {
        const role = await prisma.app_roles.create({ data: { name: `E2E complaint scope ${Date.now()}`, branch_id: homeBranchId, allowed_modules: ['complaints'], is_admin: false } });
        roleId = role.id;
        await prisma.user_role_assignments.update({ where: { id: account.id }, data: { role_id: role.id, updated_at: new Date() } });
        roleChanged = true;
        const session = await tokenService.createSession({ id: account.user_id, email: account.email }, 'E2E-Complaint-Branch-Scope', '127.0.0.1');
        sessionId = session.sessionId;
        if (!employeeId) {
          const employee = await prisma.employees.create({ data: { first_name: 'E2E', last_name: 'Complaint Owner', email: account.email, branch_id: homeBranchId } });
          employeeId = employee.id;
          createdEmployeeId = employee.id;
        }
        const profileResponse = await fetch(`${baseUrl}/api/v1/employees/me/profile-data`, { headers: { ...authHeaders, Authorization: `Bearer ${session.accessToken}` } });
        if (!profileResponse.ok) throw new Error(`Could not resolve test caller employee profile: HTTP ${profileResponse.status}`);
        const profileBody = await profileResponse.json() as any;
        const callerEmployeeId = profileBody.data?.employee?.id;
        if (!callerEmployeeId) throw new Error('Test account has no linked employee profile for self-complaint check');
        const response = await fetch(`${baseUrl}/api/v1/hr/complaints`, {
          method: 'POST', headers: { ...authHeaders, Authorization: `Bearer ${session.accessToken}` },
          body: JSON.stringify({ type: 'suggestion', entry_date: new Date().toISOString().slice(0, 10), target_to: 'HR', subject: `E2E complaint ${Date.now()}`, details: 'Branch scope check', employee_id: callerEmployeeId, branch_id: foreignBranchId }),
        });
        if (response.status !== 403) throw new Error(`Self-submitted cross-branch complaint should return 403; got ${response.status}: ${(await response.text()).slice(0, 120)}`);
      } finally {
        if (roleChanged) await prisma.user_role_assignments.update({ where: { id: account.id }, data: { role_id: account.role_id, updated_at: new Date() } });
        if (sessionId) await prisma.user_sessions.deleteMany({ where: { id: sessionId } });
        if (roleId) await prisma.app_roles.deleteMany({ where: { id: roleId } });
        if (createdEmployeeId) await prisma.employees.deleteMany({ where: { id: createdEmployeeId } });
      }
    });

    await step('Profile', 'GET /api/v1/employees/me/profile-data returns the authenticated profile from Prisma', async () => {
      const res = await fetch(`${baseUrl}/api/v1/employees/me/profile-data`, { headers: authHeaders });
      if (!res.ok) throw new Error(`Profile request returned HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`);
      const body = await res.json() as any;
      if (!body.success || !body.data || !Array.isArray(body.data.directReports)) {
        throw new Error('Profile response is missing the standard API envelope or direct reports list');
      }
      if (body.data.employee && typeof body.data.employee.id !== 'string') {
        throw new Error('Profile employee record is missing its database ID');
      }
    });
}
