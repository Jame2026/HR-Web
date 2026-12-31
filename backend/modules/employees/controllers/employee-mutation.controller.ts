import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { assertRecordAccess, getModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { classifyFields, parseEmployeePatch } from '../policies/employee-update-policy.js';
import { assertCanEditEmployeeRecords } from '../policies/employee-manage-access.js';
import { projectEmployee } from '../mappers/employee-projection.js';
import { cacheService } from '../../../services/cache.service.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { employeeMutationService, EmployeeMutationService } from '../services/employee-mutation.service.js';

const uuid = z.uuid();
type PatchData = ReturnType<typeof parseEmployeePatch>['data'];
const candidateProfileSyncSchema = z.object({
  location: z.string().max(20000).nullable().optional(),
  education: z.string().max(20000).nullable().optional(),
  work_experience: z.string().max(20000).nullable().optional(),
  skills: z.array(z.string().max(500)).max(100).optional(),
  languages: z.array(z.string().max(500)).max(100).optional(),
  expected_salary: z.number().min(0).max(9999999999.99).nullable().optional(),
  notice_period: z.string().max(20000).nullable().optional(),
  resume_url: z.string().max(4000).nullable().optional(),
  resume_name: z.string().max(500).nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide a candidate profile field to update');

function parseCandidateProfile(input: unknown) {
  const result = candidateProfileSyncSchema.safeParse(input);
  if (!result.success) throw new ValidationError('Invalid linked candidate profile update', z.flattenError(result.error));
  return result.data;
}

function parseUpdateBody(body: unknown) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ValidationError('Invalid employee update', { errors: ['Body must be an object'] });
  }
  const { candidateProfile: rawProfile, ...fields } = body as Record<string, unknown>;
  const candidateProfile = 'candidateProfile' in body ? parseCandidateProfile(rawProfile) : undefined;
  const { data, errors } = parseEmployeePatch(fields);
  if (errors.length) throw new ValidationError('Invalid employee update', { errors });
  return { data, candidateProfile };
}

type EmployeeTarget = { id: string; branch_id: string | null };

async function assertEmployeeScope(req: Request, data: PatchData, target: EmployeeTarget) {
  const { payroll, selfOnly } = classifyFields(Object.keys(data));
  const access = await getModuleAccess(req, 'employees');
  const record = { employeeId: target.id, branchId: target.branch_id };
  const editingSelf = selfOnly && target.id === access.employeeId;
  if (!editingSelf) {
    assertRecordAccess(access, record, { allowOwn: false });
    await assertCanEditEmployeeRecords(req);
  }
  if (payroll) await assertPayrollAccess(req, record);
  if ('branch_id' in data && data.branch_id !== target.branch_id) {
    assertRecordAccess(access, { branchId: data.branch_id as string | null }, { allowOwn: false });
  }
  return access;
}

async function assertPayrollAccess(req: Request, record: { employeeId: string; branchId: string | null }) {
  const payrollAccess = await getModuleAccess(req, 'payroll');
  if (!canAccessRecord(payrollAccess, record, { allowOwn: false })) throw new ForbiddenError('Payroll access is required to change pay details');
}

async function validateManagers(service: EmployeeMutationService, employeeId: string, data: PatchData) {
  const reportsTo = data.reports_to;
  if (typeof reportsTo === 'string') {
    if (reportsTo === employeeId) throw new ValidationError('An employee cannot report to themselves');
    if (!(await service.managerExists(reportsTo))) throw new ValidationError('Manager must be an existing employee');
  }
  if (data.line_manager === employeeId) throw new ValidationError('An employee cannot report to themselves');
}

async function assertNoDuplicates(service: EmployeeMutationService, employeeId: string, data: PatchData, access: ModuleAccess) {
  if (!('email' in data || 'phone' in data)) return;
  const duplicates = await service.findDuplicates(employeeId, data.email as string | null, data.phone as string | null, access);
  const name = (row: NonNullable<typeof duplicates.email>) => row.display_name || row.full_name || `${row.first_name} ${row.last_name}`.trim();
  if (duplicates.email) throw new ConflictError(`${name(duplicates.email)} already has this email`);
  if (duplicates.phone) throw new ConflictError(`${name(duplicates.phone)} already has this phone number`);
}

export class EmployeeMutationController extends BaseController {
  constructor(private readonly service: EmployeeMutationService = employeeMutationService) { super(); }

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid employee ID');
      const { data, candidateProfile } = parseUpdateBody(req.body);
      const target = await this.service.findTarget(id.data);
      if (!target) throw new NotFoundError('Employee not found');

      const access = await assertEmployeeScope(req, data, target);
      await validateManagers(this.service, target.id, data);
      await assertNoDuplicates(this.service, target.id, data, access);
      const row = await this.service.updateEmployee(req, target.id, target.branch_id, data, candidateProfile);
      cacheService.invalidatePrefix('http:');
      return this.ok(res, projectEmployee(row as unknown as Record<string, unknown>, true));
    } catch (error) { next(error); }
  };
}

export const employeeMutationController = new EmployeeMutationController();
