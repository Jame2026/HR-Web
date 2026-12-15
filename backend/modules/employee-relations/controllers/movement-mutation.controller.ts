import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { employeeScopeWhere, getModuleAccess, assertRecordAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { serializeModelRow } from '../../../services/model-fields.js';
import { projectEmployee } from '../../employees/mappers/employee-projection.js';
import { PAYROLL_FIELDS } from '../../employees/policies/employee-update-policy.js';
import { NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { parseMovementBody, parseMovementBulkBody } from '../policies/movement-patch-policy.js';
import { movementMutationService } from '../services/movement-mutation.service.js';
import { previewMovementCorrections } from '../services/movement-correction-preview.service.js';

const privateSnapshotFields = new Set([...PAYROLL_FIELDS, 'salary', 'new_salary', 'salary_after', 'salary_type', 'salary_freq', 'salary_currency', 'salary_after_freq', 'salary_after_currency', 'contract_rate_type']);
const parseId = (value: unknown) => {
  const result = z.uuid().safeParse(value);
  if (!result.success) throw new ValidationError('Invalid movement or employee ID');
  return result.data;
};
function includeEmployee(value: unknown) {
  if (value === undefined) return false;
  if (typeof value !== 'string' || !value.split(',').every((token) => ['employee', 'employees'].includes(token.trim()))) throw new ValidationError('Unsupported include');
  return true;
}

function projectMovement(row: Record<string, unknown>, pay: boolean, include: boolean) {
  const out = serializeModelRow('employee_movements', row);
  delete out.employee_delta;
  delete out.authorized_by;
  if (!pay) for (const name of ['previous_values', 'new_values']) {
    const snapshot = out[name];
    if (snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot)) out[name] = Object.fromEntries(Object.entries(snapshot).filter(([key]) => !privateSnapshotFields.has(key)));
  }
  if (include && out.employees) out.employees = projectEmployee(out.employees as Record<string, unknown>, false);
  else delete out.employees;
  return out;
}

export const movementMutationController = {
  list: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { include, includeDeleted, ...filters } = req.query;
      const embedded = includeEmployee(include);
      if (includeDeleted !== undefined && includeDeleted !== 'true' && includeDeleted !== 'false') throw new ValidationError('includeDeleted must be true or false');
      const where: Record<string, unknown> = includeDeleted === 'true' ? {} : { deleted_at: null };
      for (const [key, value] of Object.entries(filters)) {
        if (!['employee_id', 'movement_type', 'branch_id'].includes(key) || typeof value !== 'string') throw new ValidationError(`Unsupported filter: ${key}`);
        const values = value.split(',');
        if (values.length > 500) throw new ValidationError('Too many filter values');
        if (key !== 'movement_type') values.forEach(parseId);
        where[key] = values.length > 1 ? { in: values } : values[0];
      }
      const access = await getModuleAccess(req, 'employees');
      const payroll = await getModuleAccess(req, 'payroll');
      // A deleted employee's movements are never listed, even if a row predates the delete cascade.
      const rows = await prisma.employee_movements.findMany({ where: { ...where, employees: { deleted_at: null, ...employeeScopeWhere(access) } },
        include: { employees: embedded ? true : { select: { id: true, branch_id: true } } },
        orderBy: [{ effective_date: 'desc' }, { created_at: 'desc' }, { id: 'desc' }], take: 2000,
      });
      res.json({ success: true, data: rows.map((row) => projectMovement(row, canAccessRecord(payroll, { employeeId: row.employee_id, branchId: row.employees.branch_id }), embedded)) });
    } catch (error) { next(error); }
  },
  get: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseId(req.params.id);
      const embedded = includeEmployee(req.query.include);
      const row = await prisma.employee_movements.findFirst({
        where: { id, deleted_at: null, employees: { deleted_at: null } },
        include: { employees: true },
      });
      if (!row) throw new NotFoundError('Movement not found');
      const access = await getModuleAccess(req, 'employees');
      const target = { employeeId: row.employee_id, branchId: row.employees.branch_id };
      assertRecordAccess(access, target);
      const payroll = await getModuleAccess(req, 'payroll');
      res.json({ success: true, data: projectMovement(row, canAccessRecord(payroll, target), embedded) });
    } catch (error) { next(error); }
  },
  create: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payroll = await getModuleAccess(req, 'payroll');
      const row = await movementMutationService.create(req.user!, parseMovementBody(req.body, 'create'));
      res.status(201).json({ success: true, data: projectMovement(row, canAccessRecord(payroll, { employeeId: row.employee_id, branchId: row.branch_id }), false) });
    } catch (error) { next(error); }
  },
  /** Validates a batch of would-be movements without saving anything: the same checks `create` runs, per row. */
  validateBulk: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rows = parseMovementBulkBody(req.body);
      const results = await movementMutationService.previewMany(req.user!, rows);
      res.json({ success: true, data: { results } });
    } catch (error) { next(error); }
  },
  /** Creates a whole batch in one transaction: every row lands, or (on the first failure) none do. */
  createBulk: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payroll = await getModuleAccess(req, 'payroll');
      const rows = parseMovementBulkBody(req.body);
      const created = await movementMutationService.createMany(req.user!, rows);
      res.status(201).json({
        success: true,
        data: { count: created.length, movements: created.map((row) => projectMovement(row, canAccessRecord(payroll, { employeeId: row.employee_id, branchId: row.branch_id }), false)) },
      });
    } catch (error) { next(error); }
  },
  update: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payroll = await getModuleAccess(req, 'payroll');
      const row = await movementMutationService.update(req.user!, parseId(req.params.id), parseMovementBody(req.body, 'update'));
      res.json({ success: true, data: projectMovement(row, canAccessRecord(payroll, { employeeId: row.employee_id, branchId: row.branch_id }), false) });
    } catch (error) { next(error); }
  },
  remove: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const revision = req.query.expected_updated_at;
      if (revision !== undefined && (typeof revision !== 'string' || !z.iso.datetime({ offset: true }).safeParse(revision).success)) throw new ValidationError('Invalid movement revision');
      const row = await movementMutationService.remove(req.user!, parseId(req.params.id), revision as string | undefined);
      res.json({ success: true, data: { id: row.id, employee_id: row.employee_id } });
    } catch (error) { next(error); }
  },
  preview: async (req: Request, res: Response, next: NextFunction) => {
    try { res.json({ success: true, data: await previewMovementCorrections(req, parseId(req.query.employee_id)) }); }
    catch (error) { next(error); }
  },
};
