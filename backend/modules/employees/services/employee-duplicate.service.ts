import { prisma } from '../../../config/database.js';
import { canAccessRecord, type ModuleAccess } from '../../../services/module-access-policy.js';

const basicSelect = { id: true, first_name: true, last_name: true, display_name: true, full_name: true, branch_id: true } as const;
const digits = (value: string) => value.replace(/\D/g, '').replace(/^855/, '').replace(/^0+/, '');

export class EmployeeDuplicateService {
  async check(input: { excludeId?: string | null; email?: string | null; phone?: string | null; employeeCode?: string | null }, access: ModuleAccess) {
    const cleanEmail = input.email?.trim();
    const phoneDigits = input.phone ? digits(input.phone) : '';
    const [emailMatch, phoneCandidates, employeeCodeMatch] = await Promise.all([
      cleanEmail ? prisma.employees.findFirst({
        where: { deleted_at: null, email: { equals: cleanEmail, mode: 'insensitive' }, ...(input.excludeId ? { id: { not: input.excludeId } } : {}) },
        select: basicSelect,
      }) : null,
      phoneDigits.length >= 6 ? prisma.$queryRaw<Array<{ id: string; first_name: string; last_name: string; display_name: string | null; full_name: string | null; phone: string | null; branch_id: string | null }>>`
        SELECT id, first_name, last_name, display_name, full_name, phone, branch_id FROM public.employees
        WHERE deleted_at IS NULL AND regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') LIKE ${'%' + phoneDigits}
          AND (${input.excludeId ?? null}::uuid IS NULL OR id <> ${input.excludeId ?? null}::uuid)
        LIMIT 20` : [],
      input.employeeCode?.trim() ? prisma.employees.findFirst({
        where: { deleted_at: null, employee_code: { equals: input.employeeCode.trim(), mode: 'insensitive' }, ...(input.excludeId ? { id: { not: input.excludeId } } : {}) },
        select: { id: true },
      }) : null,
    ]);
    const phoneMatch = phoneCandidates.find((row) => row.phone && digits(row.phone) === phoneDigits) || null;
    const strip = (row: typeof emailMatch) => {
      if (!row) return null;
      if (!canAccessRecord(access, { employeeId: row.id, branchId: row.branch_id }, { allowOwn: false })) {
        return { id: '', first_name: '', last_name: '', display_name: 'Another employee', full_name: 'Another employee' };
      }
      return { id: row.id, first_name: row.first_name, last_name: row.last_name, display_name: row.display_name, full_name: row.full_name };
    };
    return { email: strip(emailMatch), phone: strip(phoneMatch), employeeCode: Boolean(employeeCodeMatch) };
  }
}

export const employeeDuplicateService = new EmployeeDuplicateService();
