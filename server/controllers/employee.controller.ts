import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from './base.controller.js';
import { EmployeeService, employeeService } from '../services/employee.service.js';
import { assertRecordAccess, getModuleAccess, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';
import { projectEmployee } from '../services/employee-projection.js';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';

/** Full rows for employees the caller may manage ('employees' module + branch) or themselves; basic fields otherwise. */
function project<T extends { id: string; branch_id?: string | null }>(access: ModuleAccess, row: T) {
  return projectEmployee(row as T & Record<string, unknown>, canAccessRecord(access, { employeeId: row.id, branchId: row.branch_id ?? null }));
}

export class EmployeeController extends BaseController {
  constructor(private service: EmployeeService = employeeService) {
    super();
  }
  importEmployees = async (req: Request, res: Response, next: NextFunction) => {
    try { const result = await this.service.importEmployees(req.body.employees); return this.created(res, result, 'Employees imported'); }
    catch (err) { next(err); }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 20;
      const search = req.query.search as string;

      const [result, access] = await Promise.all([this.service.listEmployees({ page, limit }, search), getModuleAccess(req, 'employees')]);
      return this.paginated(res, { ...result, items: result.items.map((row) => project(access, row)) } as typeof result, 'Employees retrieved successfully');
    } catch (err) {
      next(err);
    }
  };

  directory = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const includeDeleted = req.query.includeDeleted === 'true';
      const access = await getModuleAccess(req, 'employees');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Employee directory access is required');
      const requestedBranchId = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;
      if (requestedBranchId && !z.string().uuid().safeParse(requestedBranchId).success) throw new ValidationError('Invalid branch ID');
      if (requestedBranchId) assertRecordAccess(access, { branchId: requestedBranchId }, { allowOwn: false });
      const branchId = requestedBranchId || (access.global ? undefined : access.branchId || undefined);
      const rows = await this.service.listDirectory(
        typeof req.query.search === 'string' ? req.query.search : undefined,
        branchId,
        typeof req.query.employeeCode === 'string' ? req.query.employeeCode : undefined,
        includeDeleted && access.global,
      );
      return this.ok(res, rows.map((row) => project(access, row)));
    }
    catch (err) { next(err); }
  };

  managerNames = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawIds = z.string().min(36).max(18499).safeParse(req.query.ids);
      if (!rawIds.success) throw new ValidationError('Provide between 1 and 500 employee IDs');
      const ids = [...new Set(rawIds.data.split(',').map((id) => id.trim()))];
      if (ids.length > 500 || ids.some((id) => !z.string().uuid().safeParse(id).success)) {
        throw new ValidationError('Employee IDs must be valid UUIDs, up to 500 IDs');
      }
      const [rows, access] = await Promise.all([
        this.service.getManagerNames(ids),
        getModuleAccess(req, 'employees'),
      ]);
      return this.ok(res, rows.map((row) => project(access, row)));
    } catch (err) { next(err); }
  };

  directoryMetadata = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const raw = typeof req.query.emails === 'string' ? req.query.emails : '';
      return this.ok(res, await this.service.getDirectoryMetadata(raw.split(',').map((x) => x.trim()).filter(Boolean)));
    } catch (err) { next(err); }
  };

  assetCatalog = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: z.string().uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid asset catalog filters', query.error.flatten());
      const access = await getModuleAccess(req, 'employees');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Employee management access is required');
      if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
      const branchId = query.data.branchId || (access.global ? null : access.branchId);
      return this.ok(res, await this.service.listAssetCatalog(branchId));
    } catch (error) { next(error); }
  };

  assets = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid employee ID');
      const employee = await this.service.getEmployeeById(id.data);
      const access = await getModuleAccess(req, 'employees');
      assertRecordAccess(access, { employeeId: id.data, branchId: employee.branch_id ?? null }, { allowOwn: true });
      return this.ok(res, await this.service.listEmployeeAssets(id.data));
    } catch (error) { next(error); }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const [result, access] = await Promise.all([this.service.getEmployeeById(req.params.id), getModuleAccess(req, 'employees')]);
      return this.ok(res, project(access, result));
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const access = await getModuleAccess(req, 'employees');
      // Creating employees needs the employees module for the target branch (global admins for no branch).
      assertRecordAccess(access, { branchId: req.body.branchId ?? null }, { allowOwn: false });
      const result = await this.service.createEmployee(req.body);
      return this.created(res, result, 'Employee created successfully');
    } catch (err) {
      next(err);
    }
  };
}

export const employeeController = new EmployeeController();
