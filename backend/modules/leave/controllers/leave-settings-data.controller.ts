import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { prisma } from '../../../config/database.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { leaveSettingsDataService } from '../services/leave-settings-data.service.js';
import { previewAnnualLeaveProrate } from '../services/leave-prorate-preview.service.js';
import { leaveTypePolicyConfigSchema, partialMonthRuleIssues } from '../policies/leave-type-policy-config.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

const leaveTypeSchema = z.object({
  id: z.uuid().optional(), code: z.string().trim().min(1).max(20), name: z.string().trim().min(1).max(200),
  period_type: z.enum(['daily', 'hourly']), rate: z.number().min(0).max(100), allow_compensatory: z.boolean(), is_unpaid: z.boolean(),
  eligible_for: z.enum(['both', 'male', 'female']), excluded_contract_types: z.array(z.string().trim().max(100)).max(100),
  request_in_advance: z.boolean(), require_attachment: z.boolean(), is_active: z.boolean().default(true),
  default_days: z.number().optional(), created_at: z.string().optional(), updated_at: z.string().optional(),
  color: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, 'Colour must be a hex value such as #3B82F6').nullable().optional(),
  short_code: z.string().trim().min(1).max(10).nullable().optional(),
  policy_config: leaveTypePolicyConfigSchema.partial().optional(),
}).strict();
const ruleSchema = z.object({
  id: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/), code: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(200), leave_type_codes: z.array(z.string().trim().min(1).max(20)).max(100),
  total_employee: z.number().int().min(0).max(1_000_000).default(0), remark: z.string().max(2000).default(''),
  status: z.enum(['Active', 'Disabled']),
  target_criteria: z.object({ type: z.enum(['nationality', 'contract', 'department', 'all']), values: z.array(z.string().max(200)).max(200) }).strict().or(z.object({}).strict()),
}).strict();
const proratePreviewSchema = z.object({
  employee_id: z.uuid(),
  leave_type_id: z.uuid().optional(),
  code: z.string().trim().min(1).max(20),
  name: z.string().trim().max(200).optional(),
  policy_config: leaveTypePolicyConfigSchema.partial().optional(),
  as_of: z.iso.date().optional(),
}).strict();
async function requireGlobalAdmin(req: Request) {
  if (!(await getModuleAccess(req, 'leave')).global) throw new ForbiddenError('Global administrator access required');
}
function parseId(id: string) {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) throw new ValidationError('Invalid rule ID');
  return id;
}
async function audit(req: Request, action: string, entityType: string, entityId: string | null, description: string) {
  try {
    await prisma.audit_logs.create({ data: {
      module: 'leave', action, entity_type: entityType, entity_id: entityId,
      actor_name: req.user?.email || 'Unknown', actor_role: req.user?.role || 'Staff', description,
    } });
  } catch { /* Audit must never fail the mutation itself. */ }
}

export class LeaveSettingsDataController extends BaseController {
  listTypes = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await leaveSettingsDataService.listTypes()); } catch (error) { next(error); }
  };
  saveType = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = leaveTypeSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid leave type', z.flattenError(input.error));
      const ruleIssues = partialMonthRuleIssues(input.data.policy_config ?? {});
      if (ruleIssues.length > 0) {
        throw new ValidationError('Invalid partial-month earning rules', { partial_month_rules: ruleIssues });
      }
      await requireGlobalAdmin(req);
      const saved = await leaveSettingsDataService.saveType(input.data);
      await audit(req, input.data.id ? 'updated' : 'created', 'leave_type', saved.id, `Saved leave type ${saved.name} (${saved.code})`);
      return this.ok(res, saved);
    } catch (error) { next(error); }
  };
  previewProrate = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = proratePreviewSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid pro-rate preview request', z.flattenError(input.error));
      await requireGlobalAdmin(req);
      return this.ok(res, await previewAnnualLeaveProrate({
        employeeId: input.data.employee_id,
        leaveTypeId: input.data.leave_type_id,
        code: input.data.code,
        name: input.data.name,
        policyConfig: input.data.policy_config,
        asOf: input.data.as_of,
      }));
    } catch (error) { next(error); }
  };
  listPolicies = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await leaveSettingsDataService.listPolicies()); } catch (error) { next(error); }
  };
  listRules = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await leaveSettingsDataService.listRules()); } catch (error) { next(error); }
  };
  saveRule = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = ruleSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid leave entitlement rule', z.flattenError(input.error));
      await requireGlobalAdmin(req);
      const saved = await leaveSettingsDataService.saveRule({ ...input.data, target_criteria: input.data.target_criteria as Prisma.InputJsonValue });
      await audit(req, 'updated', 'leave_entitlement_rule', saved.id, `Saved leave entitlement rule ${saved.name} (${saved.code})`);
      return this.ok(res, saved);
    } catch (error) { next(error); }
  };
  toggleRule = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await requireGlobalAdmin(req);
      const toggled = await leaveSettingsDataService.toggleRule(parseId((req.params.id as string)));
      await audit(req, 'updated', 'leave_entitlement_rule', toggled.id, `Set leave entitlement rule ${toggled.name} to ${toggled.status}`);
      return this.ok(res, toggled);
    } catch (error) { next(error); }
  };
  deleteRule = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await requireGlobalAdmin(req);
      const id = parseId((req.params.id as string));
      await leaveSettingsDataService.deleteRule(id);
      await audit(req, 'deleted', 'leave_entitlement_rule', id, 'Deleted leave entitlement rule');
      return this.ok(res, { id });
    } catch (error) { next(error); }
  };
}
export const leaveSettingsDataController = new LeaveSettingsDataController();
