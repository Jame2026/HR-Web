import { prisma } from '../config/database.js';

const basicSelect = { id: true, first_name: true, last_name: true, display_name: true, full_name: true } as const;
const digits = (value: string) => value.replace(/\D/g, '').replace(/^855/, '').replace(/^0+/, '');

export class EmployeeDuplicateService {
  async check(input: { excludeId?: string | null; email?: string | null; phone?: string | null; employeeCode?: string | null }) {
    const cleanEmail = input.email?.trim();
    const phoneDigits = input.phone ? digits(input.phone) : '';
    const [emailMatch, phoneCandidates, employeeCodeMatch] = await Promise.all([
      cleanEmail ? prisma.employees.findFirst({
        where: { deleted_at: null, email: { equals: cleanEmail, mode: 'insensitive' }, ...(input.excludeId ? { id: { not: input.excludeId } } : {}) },
        select: basicSelect,
      }) : null,
      phoneDigits.length >= 6 ? prisma.$queryRaw<Array<{ id: string; first_name: string; last_name: string; display_name: string | null; full_name: string | null; phone: string | null }>>`
        SELECT id, first_name, last_name, display_name, full_name, phone FROM public.employees
        WHERE deleted_at IS NULL AND regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') LIKE ${'%' + phoneDigits}
          AND (${input.excludeId ?? null}::uuid IS NULL OR id <> ${input.excludeId ?? null}::uuid)
        LIMIT 20` : [],
      input.employeeCode?.trim() ? prisma.employees.findFirst({
        where: { deleted_at: null, employee_code: { equals: input.employeeCode.trim(), mode: 'insensitive' }, ...(input.excludeId ? { id: { not: input.excludeId } } : {}) },
        select: { id: true },
      }) : null,
    ]);
    const phoneMatch = phoneCandidates.find((row) => row.phone && digits(row.phone) === phoneDigits) || null;
    const strip = (row: typeof emailMatch) => row ? {
      id: row.id, first_name: row.first_name, last_name: row.last_name,
      display_name: row.display_name, full_name: row.full_name,
    } : null;
    return { email: strip(emailMatch), phone: strip(phoneMatch), employeeCode: Boolean(employeeCodeMatch) };
  }
}

export const employeeDuplicateService = new EmployeeDuplicateService();
