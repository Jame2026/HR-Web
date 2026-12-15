import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import type { ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { parseModelData, serializeModelRow } from '../../../services/model-fields.js';
import { projectEmployee } from '../../employees/mappers/employee-projection.js';
import { employeeRelationsService, EmployeeRelationsService } from '../services/employee-relations.service.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { actorDisplayName } from '../../../services/actor-name.js';
import { assertStorageUrl } from '../../documents-storage/services/storage-url-policy.js';
import { withoutLegacyPay } from '../policies/movement-pay-fields.js';

const uuid = z.uuid();
const blocked = ['id', 'created_at', 'updated_at', 'recorded_by'];
const SELF_COMPLAINT_FIELDS = new Set(['employee_id', 'branch_id', 'type', 'entry_date', 'target_to', 'target_category', 'show_identity', 'subject', 'details', 'suggestion', 'attachment_url', 'attachment_name', 'status', 'remark']);
const ANONYMOUS_LOCKED_FIELDS = ['show_identity', 'employee_id'] as const;
const withoutBlocked = (body: unknown) => (body && typeof body === 'object' && !Array.isArray(body)
  ? Object.fromEntries(Object.entries(body).filter(([key]) => !blocked.includes(key)))
  : body);
const complaintActor = async (req: Request) => ({ name: await actorDisplayName(req), role: req.user?.role || 'Staff' });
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
      const payroll = await getModuleAccess(req, 'payroll');
      const rows = await this.service.listLegacyMovements(access.branchId, access.global);
      return this.ok(res, rows.map((row) => (canAccessRecord(payroll, { branchId: row.branch_id }, { allowOwn: false }) ? row : withoutLegacyPay(row))));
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
      const { data, errors } = parseModelData('complaints_suggestions', withoutBlocked(req.body), { mode: 'create', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid entry', { errors });
      const access = await getModuleAccess(req, 'complaints');
      const employeeId = (data.employee_id as string | null) ?? access.employeeId ?? null;
      const employee = employeeId ? await this.service.complaintEmployee(employeeId) : null;
      if (employeeId && !employee) throw new NotFoundError('Employee not found');
      const branchId = employee?.branch_id ?? (data.branch_id as string | null) ?? null;
      const own = Boolean(employeeId && employeeId === access.employeeId);
      const manager = canManage(access, branchId);
      if (own) {
        if ('branch_id' in data && (data.branch_id as string | null) !== branchId) throw new ForbiddenError('A self-submitted complaint must use the employee branch');
      } else if (!manager) {
        throw new ForbiddenError('Complaints access is required to record for someone else');
      }
      if (!manager) {
        const extra = Object.keys(data).filter((key) => !SELF_COMPLAINT_FIELDS.has(key));
        if (extra.length) throw new ForbiddenError(`You cannot set these fields on your own entry: ${extra.join(', ')}`);
        if ('status' in data && data.status !== 'pending') throw new ForbiddenError('A new entry starts as pending');
        if (data.remark) throw new ForbiddenError('Only the complaints team can add a remark');
      }
      assertStorageUrl(req, 'attachment_url', data.attachment_url);
      const actor = await complaintActor(req);
      const row = await this.service.createComplaint({ ...data, employee_id: employeeId, branch_id: branchId, recorded_by: actor.name }, actor);
      return this.created(res, redact(row as unknown as Record<string, any>));
    } catch (error) { next(error); }
  };

  updateComplaint = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid ID');
      const { data, errors } = parseModelData('complaints_suggestions', withoutBlocked(req.body), { mode: 'update', protected: blocked });
      if (errors.length) throw new ValidationError('Invalid update', { errors });
      const row = await this.service.getComplaint(id.data);
      const access = await getModuleAccess(req, 'complaints');
      if (!canManage(access, row.branch_id)) throw new ForbiddenError('Complaints access is required');
      if ('branch_id' in data && !canManage(access, (data.branch_id as string | null) ?? null)) throw new ForbiddenError('Moving this entry to that branch is not permitted');
      if (row.show_identity === false && ANONYMOUS_LOCKED_FIELDS.some((field) => field in data && (data[field] ?? null) !== (row[field] ?? null))) {
        throw new ForbiddenError('The identity on an anonymous entry cannot be changed');
      }
      assertStorageUrl(req, 'attachment_url', data.attachment_url, row.attachment_url);
      return this.ok(res, redact(await this.service.updateComplaint(id.data, data, await complaintActor(req)) as unknown as Record<string, any>));
    } catch (error) { next(error); }
  };

  deleteComplaint = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid ID');
      const row = await this.service.getComplaint(id.data);
      const access = await getModuleAccess(req, 'complaints');
      if (!canManage(access, row.branch_id)) throw new ForbiddenError('Complaints access is required');
      await this.service.deleteComplaint(id.data, await complaintActor(req), redact(row as unknown as Record<string, any>));
      return this.ok(res, { id: id.data });
    } catch (error) { next(error); }
  };
}
export const employeeRelationsController = new EmployeeRelationsController();
