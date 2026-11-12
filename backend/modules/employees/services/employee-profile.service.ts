import { prisma } from '../../../config/database.js';

export interface ProfileIdentity {
  userId: string;
  email?: string;
  employeeId?: string | null;
}

function phoneVariants(email?: string) {
  if (!email?.toLowerCase().endsWith('@phone.hrmsystem.local')) return [];
  const digits = email.toLowerCase().split('@')[0].replace(/\D/g, '');
  const local = digits.replace(/^855/, '0');
  const tail = local.replace(/^0+/, '');
  return tail ? [local, tail, `+855${tail}`, `855${tail}`] : [];
}

export class EmployeeProfileService {
  async getProfile(identity: ProfileIdentity) {
    const email = identity.email?.toLowerCase();
    const syntheticEmail = email?.endsWith('@phone.hrmsystem.local') ? email : undefined;
    const phones = phoneVariants(email);
    const employee = await prisma.employees.findFirst({
      where: {
        deleted_at: null,
        ...(identity.employeeId ? { id: identity.employeeId } : { OR: [
          { id: identity.userId },
          ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : []),
          ...(syntheticEmail ? [{ email: { equals: syntheticEmail, mode: 'insensitive' as const } }] : []),
          ...(phones.length ? [{ phone: { in: phones } }] : []),
        ] }),
      },
      select: {
        id: true, first_name: true, last_name: true, avatar_url: true, role: true, position: true,
        department: true, status: true, join_date: true, start_date: true, phone: true, reports_to: true,
        email: true, location: true, education: true, work_experience: true, skills: true, languages: true,
        expected_salary: true, notice_period: true, resume_url: true, resume_name: true,
        candidate_code: true, candidate_id: true, employee_code: true, employment_type: true,
        contract_type: true, site: true, code_bu: true, bu_full_name: true,
        branches: { select: { name: true } },
        work_locations: { select: { name: true } },
      },
    });
    if (!employee) return { employee: null, manager: null, directReports: [] };

    const candidateWhere = employee.candidate_id
      ? { id: employee.candidate_id }
      : employee.candidate_code
        ? { candidate_code: employee.candidate_code }
        : email && !syntheticEmail
          ? { email: { equals: email, mode: 'insensitive' as const } }
          : employee.phone ? { phone: employee.phone } : null;
    const [candidate, manager, directReports] = await Promise.all([
      candidateWhere ? prisma.candidates.findFirst({
        where: { ...candidateWhere, deleted_at: null },
        select: {
          id: true, candidate_code: true, location: true, education: true, work_experience: true,
          skills: true, languages: true, expected_salary: true, notice_period: true, resume_url: true,
          resume_name: true, source: true, tags: true, notes: true, assigned_recruiter_id: true,
        },
        orderBy: { applied_at: 'desc' },
      }) : Promise.resolve(null),
      employee.reports_to
        ? prisma.employees.findFirst({ where: { id: employee.reports_to, deleted_at: null }, select: { first_name: true, last_name: true } })
        : null,
      prisma.employees.findMany({
        where: { reports_to: employee.id, deleted_at: null },
        select: { id: true, first_name: true, last_name: true, role: true, avatar_url: true },
        orderBy: { first_name: 'asc' },
      }),
    ]);

    let profile = {
      ...employee,
      expected_salary: employee.expected_salary == null ? null : Number(employee.expected_salary),
      source: null as string | null,
      assigned_recruiter_name: null as string | null,
      tags: [] as string[],
      candidate_notes: null as string | null,
      applications: [] as unknown[],
    };

    if (candidate) {
      if (!employee.candidate_code && candidate.candidate_code) {
        await prisma.employees.updateMany({
          where: { id: employee.id, candidate_code: null, deleted_at: null },
          data: { candidate_code: candidate.candidate_code, candidate_id: candidate.id },
        });
      }
      const applications = await prisma.candidate_applications.findMany({
        where: { candidate_id: candidate.id },
        include: { job_postings: { select: { title: true, department: true } } },
        orderBy: { applied_at: 'desc' },
      });
      const recruiter = candidate.assigned_recruiter_id
        ? await prisma.employees.findFirst({ where: { id: candidate.assigned_recruiter_id, deleted_at: null }, select: { first_name: true, last_name: true } })
        : null;
      const recruiterName = recruiter ? `${recruiter.last_name || ''} ${recruiter.first_name || ''}`.trim() : null;
      profile = {
        ...profile,
        candidate_id: candidate.id,
        candidate_code: profile.candidate_code || candidate.candidate_code,
        location: profile.location || candidate.location,
        education: profile.education || candidate.education,
        work_experience: profile.work_experience || candidate.work_experience,
        skills: profile.skills?.length ? profile.skills : candidate.skills,
        languages: profile.languages?.length ? profile.languages : candidate.languages,
        expected_salary: profile.expected_salary ?? (candidate.expected_salary == null ? null : Number(candidate.expected_salary)),
        notice_period: profile.notice_period || candidate.notice_period,
        resume_url: profile.resume_url || candidate.resume_url,
        resume_name: profile.resume_name || candidate.resume_name,
        source: candidate.source,
        assigned_recruiter_name: recruiterName,
        tags: candidate.tags || [],
        candidate_notes: candidate.notes,
        applications: applications.map(({ job_postings, ...application }) => ({ ...application, job_posting: job_postings })),
      };
    }

    return {
      employee: profile,
      manager: manager ? `${manager.last_name || ''} ${manager.first_name || ''}`.trim() : null,
      directReports,
    };
  }
}

export const employeeProfileService = new EmployeeProfileService();
