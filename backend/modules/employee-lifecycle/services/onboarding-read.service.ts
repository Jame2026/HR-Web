import { prisma } from '../../../config/database.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import type { ModuleAccess } from '../../../services/module-access-policy.js';
import { NotFoundError } from '../../../utils/http-error.js';

export class OnboardingReadService {
  async activity(requestId: string, access: ModuleAccess) {
    const request = await prisma.onboarding_requests.findFirst({ where: { id: requestId, deleted_at: null }, select: { id: true, employees: { select: { id: true, branch_id: true } } } });
    if (!request) throw new NotFoundError('Onboarding request not found');
    if (!canAccessRecord(access, { employeeId: request.employees.id, branchId: request.employees.branch_id })) return null;
    return prisma.audit_logs.findMany({ where: { module: { in: ['onboarding', 'onboarding-checklist', 'onboarding_requests'] }, entity_id: request.id }, orderBy: { created_at: 'desc' }, take: 200 });
  }

  async candidateFiles(requestIds: string[], access: ModuleAccess) {
    const requests = (await prisma.onboarding_requests.findMany({
      where: { id: { in: requestIds }, deleted_at: null },
      select: { id: true, employees: { select: { id: true, branch_id: true, candidate_id: true, candidate_code: true, email: true } } },
    })).filter((row) => canAccessRecord(access, { employeeId: row.employees.id, branchId: row.employees.branch_id }));
    const employees = requests.map((row) => row.employees);
    const byIds = employees.map((employee) => employee.candidate_id).filter((value): value is string => Boolean(value));
    const byCodes = employees.filter((employee) => !employee.candidate_id && employee.candidate_code).map((employee) => employee.candidate_code!);
    const byEmails = employees.filter((employee) => !employee.candidate_id && !employee.candidate_code && employee.email).map((employee) => employee.email!);
    const or = [
      ...(byIds.length ? [{ id: { in: byIds } }] : []),
      ...(byCodes.length ? [{ candidate_code: { in: byCodes } }] : []),
      ...(byEmails.length ? [{ email: { in: byEmails, mode: 'insensitive' as const } }] : []),
    ];
    const candidates = or.length ? await prisma.candidates.findMany({ where: { deleted_at: null, OR: or }, select: { id: true, email: true, candidate_code: true, full_name: true, documents: true, resume_url: true, resume_name: true } }) : [];
    const data: Record<string, (typeof candidates)[number]> = {};
    for (const request of requests) {
      const employee = request.employees;
      const candidate = (employee.candidate_id && candidates.find((row) => row.id === employee.candidate_id))
        || (employee.candidate_code && candidates.find((row) => row.candidate_code === employee.candidate_code))
        || (employee.email && uniqueByEmail(candidates, employee.email));
      if (candidate) data[request.id] = candidate;
    }
    return data;
  }
}
export const onboardingReadService = new OnboardingReadService();

function uniqueByEmail<T extends { email: string | null }>(candidates: T[], email: string): T | undefined {
  const matches = candidates.filter((row) => row.email?.toLowerCase() === email.toLowerCase());
  return matches.length === 1 ? matches[0] : undefined;
}
