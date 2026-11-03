import { Request, Response, NextFunction } from 'express';
import { BaseController } from './base.controller.js';
import { EmployeeService, employeeService } from '../services/employee.service.js';
import { assertRecordAccess, getModuleAccess, type ModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';
import { projectEmployee } from '../services/employee-projection.js';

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
      const [rows, access] = await Promise.all([
        this.service.listDirectory(
          req.query.search as string | undefined,
          req.query.branchId as string | undefined,
          req.query.employeeCode as string | undefined,
          includeDeleted,
        ),
        getModuleAccess(req, 'employees'),
      ]);
      return this.ok(res, rows.map((row) => project(access, row)));
    }
    catch (err) { next(err); }
  };

  directoryMetadata = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const raw = typeof req.query.emails === 'string' ? req.query.emails : '';
      return this.ok(res, await this.service.getDirectoryMetadata(raw.split(',').map((x) => x.trim()).filter(Boolean)));
    } catch (err) { next(err); }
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
