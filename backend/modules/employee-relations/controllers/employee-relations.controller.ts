import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import type { ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { parseModelData, serializeModelRow } from '../../../services/model-fields.js';
import { projectEmployee } from '../../employees/mappers/employee-projection.js';
import { employeeRelationsService, EmployeeRelationsService } from '../services/employee-relations.service.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

const uuid = z.uuid();
const blocked = ['id', 'created_at', 'updated_at'];
const changeStatusItemSchema = z.object({
  id: z.string().trim().min(1).max(100), name: z.string().trim().min(1).max(200), code: z.string().trim().max(100).nullable().optional(),
  remark: z.string().trim().max(1000).nullable().optional(), change_contract: z.boolean(), status: z.enum(['active', 'inactive']),
  display_order: z.number().int().min(0).max(10000),
}).strict();
const changeStatusItemsSchema = z.array(changeStatusItemSchema).max(200);
const canManage = (access: ModuleAccess, branchId: string | null) => access.global || (access.hasModule && Boolean(access.branchId && branchId === access.branchId));
function redact(row: Record<string, any>) {
  const out = serializeModelRow('complaints_suggestions', row);
  if (row.show_identity === false) {
    delete out.employee_id; delete out.recorded_by; delete out.employees;
  } else if (row.employees) out.employees = projectEmployee(row.employees, false);
  return out;
}

export class EmployeeRelationsController extends BaseController {
  constructor(private readonly service: EmployeeRelationsService = employeeRelationsService) { super(); }

  getMovementChangeStatusTypes = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await getModuleAccess(req, 'employees');
      if (!access.hasModule) throw new ForbiddenError('Employee movement access is required');
      const value = await this.service.getMovementChangeStatusTypes();
      if (!value) return this.ok(res, []);
      let parsed: unknown;
      try { parsed = JSON.parse(value); } catch { throw new ValidationError('Saved movement status settings are invalid'); }
      const result = changeStatusItemsSchema.safeParse(parsed);
      if (!result.success) throw new ValidationError('Saved movement status settings are invalid');
      return this.ok(res, result.data);
    } catch (error) { next(error); }
  };

  saveMovementChangeStatusTypes = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await getModuleAccess(req, 'employees');
      if (!access.global && !(access.hasModule && !access.branchId)) throw new ForbiddenError('Company-wide employee access is required');
      const parsed = z.object({ items: changeStatusItemsSchema }).strict().safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid movement status types', z.flattenError(parsed.error));
      await this.service.saveMovementChangeStatusTypes(JSON.stringify(parsed.data.items), req.user?.email || req.user!.id, req.user?.role || 'Staff');
      return this.ok(res, parsed.data.items);
    } catch (error) { next(error); }
  };

  legacyMovements = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await getModuleAccess(req, 'employees');
      if (!access.hasModule) return this.ok(res, []);
      return this.ok(res, await this.service.listLegacyMovements(access.branchId, access.global));
    } catch (error) { next(error); }
  };

  listComplaints = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await getModuleAccess(req, 'complaints');
      let scope: { branch_id?: string; employee_id?: string } = {};
      if (!access.global && access.hasModule && access.branchId) {
        scope = { branch_id: access.branchId };
      } else if (!access.global && !access.hasModule) {
        scope = { employee_id: access.employeeId || '00000000-0000-0000-0000-000000000000' };
      }
      return this.ok(res, (await this.service.listComplaints(scope)).map((row) => redact(row as unknown as Record<string, any>)));
    } catch (error) { next(error); }
  };

  createComplaint = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { data, errors } = parseModelData('complaints_suggestions', req.body, { mode: 'create', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid entry', { errors });
      const access = await getModuleAccess(req, 'complaints');
      const employeeId = (data.employee_id as string | null) ?? access.employeeId ?? null;
      const employee = employeeId ? await this.service.complaintEmployee(employeeId) : null;
      if (employeeId && !employee) throw new NotFoundError('Employee not found');
      const branchId = employee?.branch_id ?? (data.branch_id as string | null) ?? null;
      const own = Boolean(employeeId && employeeId === access.employeeId);
      if (own) {
        if ('branch_id' in data && (data.branch_id as string | null) !== branchId) throw new ForbiddenError('A self-submitted complaint must use the employee branch');
      } else if (!canManage(access, branchId)) {
        throw new ForbiddenError('Complaints access is required to record for someone else');
      }
      const row = await this.service.createComplaint({ ...data, employee_id: employeeId, branch_id: branchId });
      return this.created(res, redact(row as unknown as Record<string, any>));
    } catch (error) { next(error); }
  };

  updateComplaint = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid ID');
      const { data, errors } = parseModelData('complaints_suggestions', req.body, { mode: 'update', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid update', { errors });
      const row = await this.service.getComplaint(id.data);
      const access = await getModuleAccess(req, 'complaints');
      if (!canManage(access, row.branch_id)) throw new ForbiddenError('Complaints access is required');
      if ('branch_id' in data && !canManage(access, (data.branch_id as string | null) ?? null)) throw new ForbiddenError('Moving this entry to that branch is not permitted');
      return this.ok(res, redact(await this.service.updateComplaint(id.data, data) as unknown as Record<string, any>));
    } catch (error) { next(error); }
  };

  deleteComplaint = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid ID');
      const row = await this.service.getComplaint(id.data);
      const access = await getModuleAccess(req, 'complaints');
      if (!canManage(access, row.branch_id)) throw new ForbiddenError('Complaints access is required');
      await this.service.deleteComplaint(id.data);
      return this.ok(res, { id: id.data });
    } catch (error) { next(error); }
  };
}
export const employeeRelationsController = new EmployeeRelationsController();
