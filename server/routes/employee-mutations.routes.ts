import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { assertRecordAccess, getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';
import { classifyFields, parseEmployeePatch } from '../services/employee-update-policy.js';
import { projectEmployee } from '../services/employee-projection.js';
import { cacheService } from '../services/cache.service.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { employeeBulkDeleteController } from '../controllers/employee-bulk-delete.controller.js';

/** Employee updates, mounted inside the employee router (which already authenticates). */
const router = Router();
const uuid = z.string().uuid();
const basicSelect = { id: true, first_name: true, last_name: true, display_name: true, full_name: true, email: true, phone: true } as const;

const digits = (value: string) => value.replace(/\D/g, '').replace(/^855/, '').replace(/^0+/, '');

router.post('/bulk-delete', employeeBulkDeleteController.delete);

async function findDuplicates(excludeId: string | null, email?: string | null, phone?: string | null) {
  const cleanEmail = email?.trim();
  const phoneDigits = phone ? digits(phone) : '';
  const [emailMatch, phoneCandidates] = await Promise.all([
    cleanEmail ? prisma.employees.findFirst({ where: { deleted_at: null, email: { equals: cleanEmail, mode: 'insensitive' }, ...(excludeId ? { id: { not: excludeId } } : {}) }, select: basicSelect }) : null,
    // Phones are stored in mixed formats ("099 111 222", "+85599111222"), so match on digits in SQL first.
    phoneDigits.length >= 6 ? prisma.$queryRaw<Array<{ id: string; first_name: string; last_name: string; display_name: string | null; full_name: string | null; email: string | null; phone: string | null }>>`
      SELECT id, first_name, last_name, display_name, full_name, email, phone FROM public.employees
      WHERE deleted_at IS NULL AND regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') LIKE ${'%' + phoneDigits}
        AND (${excludeId}::uuid IS NULL OR id <> ${excludeId}::uuid)
      LIMIT 20` : [],
  ]);
  const phoneMatch = phoneCandidates.find((row) => row.phone && digits(row.phone) === phoneDigits) || null;
  const strip = (row: typeof emailMatch) => (row ? { id: row.id, first_name: row.first_name, last_name: row.last_name, display_name: row.display_name, full_name: row.full_name } : null);
  return { email: strip(emailMatch), phone: strip(phoneMatch) };
}

async function audit(req: Request, id: string, branchId: string | null, description: string) {
  try {
    const actor = req.user?.employeeId ? await prisma.employees.findFirst({ where: { id: req.user.employeeId }, select: { display_name: true, full_name: true, first_name: true, last_name: true } }) : null;
    await prisma.audit_logs.create({ data: {
      module: 'employees', action: 'updated', entity_type: 'employee', entity_id: id, branch_id: branchId, description,
      actor_name: actor?.display_name || actor?.full_name || `${actor?.first_name || ''} ${actor?.last_name || ''}`.trim() || req.user?.email || 'Unknown',
      actor_role: req.user?.role || 'Staff',
    } });
  } catch {
    // Audit must never fail the mutation itself.
  }
}

/** Returns the names of other employees already using an email or phone; used by forms before saving. */
router.post('/duplicate-check', validateBody(z.object({
  excludeId: uuid.nullable().optional(),
  email: z.string().max(320).nullable().optional(),
  phone: z.string().max(64).nullable().optional(),
}).strict()), async (req, res, next) => {
  try {
    res.json({ success: true, data: await findDuplicates(req.body.excludeId ?? null, req.body.email, req.body.phone) });
  } catch (error) { next(error); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const id = uuid.safeParse(req.params.id);
    if (!id.success) throw new ValidationError('Invalid employee ID');
    const { data, errors } = parseEmployeePatch(req.body);
    if (errors.length) throw new ValidationError('Invalid employee update', { errors });
    const target = await prisma.employees.findFirst({ where: { id: id.data, deleted_at: null }, select: { id: true, branch_id: true, email: true } });
    if (!target) throw new NotFoundError('Employee not found');

    const keys = Object.keys(data);
    const { payroll, selfOnly } = classifyFields(keys);
    const access = await getModuleAccess(req, 'employees');
    const own = target.id === access.employeeId;
    if (!(own && selfOnly)) assertRecordAccess(access, { employeeId: target.id, branchId: target.branch_id }, { allowOwn: false });
    if (payroll) {
      const payrollAccess = await getModuleAccess(req, 'payroll');
      if (!canAccessRecord(payrollAccess, { employeeId: target.id, branchId: target.branch_id }, { allowOwn: false })) {
        throw new ForbiddenError('Payroll access is required to change pay details');
      }
    }
    if ('branch_id' in data && data.branch_id !== target.branch_id) {
      assertRecordAccess(access, { branchId: (data.branch_id as string | null) ?? null }, { allowOwn: false });
    }
    for (const key of ['reports_to', 'line_manager'] as const) {
      const managerId = data[key];
      if (typeof managerId !== 'string') continue;
      if (managerId === target.id) throw new ValidationError('An employee cannot report to themselves');
      if (key === 'reports_to' && !(await prisma.employees.findFirst({ where: { id: managerId, deleted_at: null }, select: { id: true } }))) {
        throw new ValidationError('Manager must be an existing employee');
      }
    }
    if ('email' in data || 'phone' in data) {
      const duplicates = await findDuplicates(target.id, data.email as string | null, data.phone as string | null);
      const name = (row: NonNullable<typeof duplicates.email>) => row.display_name || row.full_name || `${row.first_name} ${row.last_name}`.trim();
      if (duplicates.email) throw new ConflictError(`${name(duplicates.email)} already has this email`);
      if (duplicates.phone) throw new ConflictError(`${name(duplicates.phone)} already has this phone number`);
    }

    const row = await prisma.employees.update({ where: { id: target.id }, data });
    // Keep the account display name in sync, as the client did after profile saves.
    if (['display_name', 'first_name', 'last_name', 'full_name'].some((key) => key in data)) {
      const displayName = row.display_name || row.full_name || `${row.first_name || ''} ${row.last_name || ''}`.trim();
      // Phone-login accounts use synthetic emails: national format (0…) and raw digits, as the client generated them.
      const raw = (row.phone || '').replace(/\D/g, '');
      const national = raw.startsWith('855') && raw.length >= 11 ? `0${raw.slice(3)}` : raw && !raw.startsWith('0') ? `0${raw}` : raw;
      const phoneEmails = raw ? [...new Set([`${national}@phone.hrmsystem.local`, `${raw}@phone.hrmsystem.local`])] : [];
      await prisma.user_role_assignments.updateMany({
        where: { deleted_at: null, OR: [
          { user_id: row.id },
          ...(row.email ? [{ email: { equals: row.email, mode: 'insensitive' as const } }] : []),
          ...phoneEmails.map((email) => ({ email: { equals: email, mode: 'insensitive' as const } })),
        ] },
        data: { display_name: displayName },
      }).catch(() => undefined);
    }
    await audit(req, row.id, row.branch_id, `Updated employee fields: ${keys.slice(0, 20).join(', ')}${keys.length > 20 ? ', …' : ''}`);
    cacheService.invalidatePrefix('http:');
    res.json({ success: true, data: projectEmployee(row as unknown as Record<string, unknown>, true) });
  } catch (error) { next(error); }
});

export const employeeMutationRoutes = router;
