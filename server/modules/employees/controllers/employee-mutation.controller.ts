import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { classifyFields, parseEmployeePatch } from '../policies/employee-update-policy.js';
import { projectEmployee } from '../mappers/employee-projection.js';
import { cacheService } from '../../../services/cache.service.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { employeeMutationService, EmployeeMutationService } from '../services/employee-mutation.service.js';

const uuid = z.string().uuid();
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

export class EmployeeMutationController extends BaseController {
  constructor(private service: EmployeeMutationService = employeeMutationService) { super(); }

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = uuid.safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid employee ID');
      const requestBody = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? { ...req.body } : req.body;
      let candidateProfile: Record<string, unknown> | undefined;
      if (requestBody && typeof requestBody === 'object' && 'candidateProfile' in requestBody) {
        const candidateInput = candidateProfileSyncSchema.safeParse((requestBody as Record<string, unknown>).candidateProfile);
        if (!candidateInput.success) throw new ValidationError('Invalid linked candidate profile update', candidateInput.error.flatten());
        candidateProfile = candidateInput.data;
        delete (requestBody as Record<string, unknown>).candidateProfile;
      }
      const { data, errors } = parseEmployeePatch(requestBody);
      if (errors.length) throw new ValidationError('Invalid employee update', { errors });
      const target = await this.service.findTarget(id.data);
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
        if (key === 'reports_to' && !(await this.service.managerExists(managerId))) throw new ValidationError('Manager must be an existing employee');
      }
      if ('email' in data || 'phone' in data) {
        const duplicates = await this.service.findDuplicates(target.id, data.email as string | null, data.phone as string | null, access);
        const name = (row: NonNullable<typeof duplicates.email>) => row.display_name || row.full_name || `${row.first_name} ${row.last_name}`.trim();
        if (duplicates.email) throw new ConflictError(`${name(duplicates.email)} already has this email`);
        if (duplicates.phone) throw new ConflictError(`${name(duplicates.phone)} already has this phone number`);
      }
      const row = await this.service.updateEmployee(req, target.id, target.branch_id, data, candidateProfile);
      cacheService.invalidatePrefix('http:');
      return this.ok(res, projectEmployee(row as unknown as Record<string, unknown>, true));
    } catch (error) { next(error); }
  };
}

export const employeeMutationController = new EmployeeMutationController();
