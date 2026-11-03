import type { Request } from 'express';
import { prisma } from '../config/database.js';

const basicSelect = { id: true, first_name: true, last_name: true, display_name: true, full_name: true, email: true, phone: true } as const;
const digits = (value: string) => value.replace(/\D/g, '').replace(/^855/, '').replace(/^0+/, '');

export class EmployeeMutationService {
  findTarget(id: string) {
    return prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true, branch_id: true, email: true } });
  }

  async findDuplicates(excludeId: string | null, email?: string | null, phone?: string | null) {
    const cleanEmail = email?.trim();
    const phoneDigits = phone ? digits(phone) : '';
    const [emailMatch, phoneCandidates] = await Promise.all([
      cleanEmail ? prisma.employees.findFirst({ where: { deleted_at: null, email: { equals: cleanEmail, mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: basicSelect }) : null,
      phoneDigits.length >= 6 ? prisma.$queryRaw<Array<{ id: string; first_name: string; last_name: string; display_name: string | null; full_name: string | null; email: string | null; phone: string | null }>>`
        SELECT id, first_name, last_name, display_name, full_name, email, phone FROM public.employees
        WHERE deleted_at IS NULL AND regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') LIKE ${'%' + phoneDigits}
          AND (${excludeId}::uuid IS NULL OR id <> ${excludeId}::uuid)
        LIMIT 20` : [],
    ]);
    const phoneMatch = phoneCandidates.find((row) => row.phone && digits(row.phone) === phoneDigits) || null;
    const strip = (row: typeof emailMatch) => row ? { id: row.id, first_name: row.first_name, last_name: row.last_name, display_name: row.display_name, full_name: row.full_name } : null;
    return { email: strip(emailMatch), phone: strip(phoneMatch) };
  }

  managerExists(id: string) {
    return prisma.employees.findFirst({ where: { id, deleted_at: null }, select: { id: true } });
  }

  async updateEmployee(req: Request, id: string, branchId: string | null, data: Record<string, unknown>) {
    const row = await prisma.$transaction(async (tx) => {
      const employee = await tx.employees.update({ where: { id }, data });
      if (['display_name', 'first_name', 'last_name', 'full_name'].some((key) => key in data)) {
        const displayName = 'display_name' in data
          ? employee.display_name || employee.full_name || `${employee.first_name || ''} ${employee.last_name || ''}`.trim()
          : 'full_name' in data
            ? employee.full_name || employee.display_name || `${employee.first_name || ''} ${employee.last_name || ''}`.trim()
            : `${employee.last_name || ''} ${employee.first_name || ''}`.trim() || employee.display_name || employee.full_name || '';
        const raw = (employee.phone || '').replace(/\D/g, '');
        const national = raw.startsWith('855') && raw.length >= 11 ? `0${raw.slice(3)}` : raw && !raw.startsWith('0') ? `0${raw}` : raw;
        const phoneEmails = raw ? [...new Set([`${national}@phone.hrmsystem.local`, `${raw}@phone.hrmsystem.local`])] : [];
        await tx.user_role_assignments.updateMany({
          where: { deleted_at: null, OR: [
            { user_id: employee.id },
            ...(employee.email ? [{ email: { equals: employee.email, mode: 'insensitive' as const } }] : []),
            ...phoneEmails.map((email) => ({ email: { equals: email, mode: 'insensitive' as const } })),
          ] },
          data: { display_name: displayName },
        });
      }
      return employee;
    });
    try {
      const actor = req.user?.employeeId ? await prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null;
      const keys = Object.keys(data);
      await prisma.audit_logs.create({ data: {
        module: 'employees', action: 'updated', entity_type: 'employee', entity_id: id, branch_id: branchId,
        description: `Updated employee fields: ${keys.slice(0, 20).join(', ')}${keys.length > 20 ? ', …' : ''}`,
        actor_name: actor?.display_name || actor?.full_name || `${actor?.first_name || ''} ${actor?.last_name || ''}`.trim() || req.user?.email || 'Unknown',
        actor_role: req.user?.role || 'Staff',
      } });
    } catch { /* Audit failure must not fail the employee update. */ }
    return row;
  }
}

export const employeeMutationService = new EmployeeMutationService();
