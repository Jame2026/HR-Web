import { getAssetAccess } from '../../it-management/assets/services/it-asset-access.js';
import { canAccessEmployeeInOrg } from '../../it-management/assets/services/asset-org-scope.js';
import { routeParam } from '../../../utils/route-param.js';
import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { EmployeeService, employeeService } from '../services/employee.service.js';
import { assertRecordAccess, getModuleAccess, requireModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../services/module-access-policy.js';
import { projectDirectoryEmployee, projectEmployee } from '../mappers/employee-projection.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { assertCanCreateEmployees } from '../policies/employee-create-access.js';
import { assertCanEditEmployeeRecords } from '../policies/employee-manage-access.js';

const EMPLOYEE_STATUSES = ['active', 'onboarding', 'probation', 'inactive', 'suspended', 'exited'] as const;
const CARD_FIELDS = new Set(['id', 'first_name', 'last_name', 'display_name', 'full_name', 'kh_name', 'foreign_name', 'title', 'position', 'department', 'division', 'branch_id', 'branches', 'avatar_url', 'status']);

function projectForCaller<T extends { id: string; branch_id?: string | null }>(access: ModuleAccess, related: Set<string>, row: T) {
  if (access.global || access.hasModule || related.has(row.id)) return project(access, row);
  return Object.fromEntries(Object.entries(projectEmployee(row as T & Record<string, unknown>, false)).filter(([key]) => CARD_FIELDS.has(key)));
}

/** Full rows for employees the caller may manage ('employees' module + branch) or themselves; basic fields otherwise. */
function project<T extends { id: string; branch_id?: string | null }>(access: ModuleAccess, row: T) {
  return projectEmployee(row as T & Record<string, unknown>, canAccessRecord(access, { employeeId: row.id, branchId: row.branch_id ?? null }));
}

export class EmployeeController extends BaseController {
  constructor(private readonly service: EmployeeService = employeeService) {
    super();
  }
  profileRelations = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid employee ID');
      const [access, payroll] = await Promise.all([getModuleAccess(req, 'employees'), getModuleAccess(req, 'payroll')]);
      const data = await this.service.getProfileRelations(id.data, (employee) => {
        const target = { employeeId: employee.id, branchId: employee.branch_id };
        assertRecordAccess(access, target);
        return { manage: canAccessRecord(access, target, { allowOwn: false }), payroll: canAccessRecord(payroll, target) };
      });
      if (!data) throw new NotFoundError('Employee not found');
      return this.ok(res, data);
    } catch (error) { next(error); }
  };
  approvalOptions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      return this.ok(res, await this.service.getApprovalOptions(req.user.id, req.user.email, req.user.branchId));
    } catch (error) { next(error); }
  };
  currentMe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) return this.ok(res, null);
      const employee = await this.service.findCurrentEmployee({ id: req.user.id, employeeId: req.user.employeeId, email: req.user.email });
      if (!employee) return this.ok(res, null);
      const date = (value: Date | null) => value?.toISOString().slice(0, 10) ?? null;
      const time = (value: Date | null) => value?.toISOString().slice(11, 19) ?? null;
      return this.ok(res, {
        ...employee, join_date: date(employee.join_date), start_date: date(employee.start_date), contract_effective_date: date(employee.contract_effective_date),
        head_of_department_id: null, leave_approval_condition: null,
        branches: employee.branches ? { ...employee.branches, latitude: employee.branches.latitude == null ? null : Number(employee.branches.latitude), longitude: employee.branches.longitude == null ? null : Number(employee.branches.longitude), work_start_time: time(employee.branches.work_start_time), work_end_time: time(employee.branches.work_end_time) } : null,
        work_locations: employee.work_locations ? { ...employee.work_locations, work_start_time: time(employee.work_locations.work_start_time), work_end_time: time(employee.work_locations.work_end_time), break_start_time: time(employee.work_locations.break_start_time), break_end_time: time(employee.work_locations.break_end_time) } : null,
      });
    } catch (error) { next(error); }
  };
  updateStatus = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      const body = z.object({ status: z.enum(EMPLOYEE_STATUSES) }).strict().safeParse(req.body);
      if (!id.success) throw new ValidationError('Invalid employee ID');
      if (!body.success) throw new ValidationError('Invalid employee status');
      const access = await requireModuleAccess(req, 'employees');
      await assertCanEditEmployeeRecords(req);
      await this.service.updateStatus(id.data, body.data.status, access, { name: req.user?.email || req.user!.id, role: req.user?.role || 'Staff' });
      return this.ok(res, { id: id.data, status: body.data.status });
    } catch (error) { next(error); }
  };
  importEmployees = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await assertCanCreateEmployees(req, req.body.employees);
      const result = await this.service.importEmployees(req.body.employees);
      return this.created(res, result, 'Employees imported');
    } catch (err) { next(err); }
  };

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 20;
      const search = req.query.search as string;

      const access = await getModuleAccess(req, 'employees');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Employee directory access is required');
      const result = await this.service.listEmployees({ page, limit }, search, access.global ? null : access.branchId);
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
      if (requestedBranchId && !z.uuid().safeParse(requestedBranchId).success) throw new ValidationError('Invalid branch ID');
      if (requestedBranchId) assertRecordAccess(access, { branchId: requestedBranchId }, { allowOwn: false });
      const branchId = requestedBranchId || (access.global ? undefined : access.branchId || undefined);
      const rows = await this.service.listDirectory(
        typeof req.query.search === 'string' ? req.query.search : undefined,
        branchId,
        typeof req.query.employeeCode === 'string' ? req.query.employeeCode : undefined,
        includeDeleted && access.global,
      );
      return this.ok(res, rows.map((row) => projectDirectoryEmployee(
        row,
        canAccessRecord(access, { employeeId: row.id, branchId: row.branch_id ?? null }),
      )));
    }
    catch (err) { next(err); }
  };

  managerNames = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawIds = z.string().min(36).max(18499).safeParse(req.query.ids);
      if (!rawIds.success) throw new ValidationError('Provide between 1 and 500 employee IDs');
      const ids = [...new Set(rawIds.data.split(',').map((id) => id.trim()))];
      if (ids.length > 500 || ids.some((id) => !z.uuid().safeParse(id).success)) {
        throw new ValidationError('Employee IDs must be valid UUIDs, up to 500 IDs');
      }
      const [rows, access, related] = await Promise.all([
        this.service.getManagerNames(ids),
        getModuleAccess(req, 'employees'),
        this.service.relatedEmployeeIds(req.user?.employeeId),
      ]);
      return this.ok(res, rows.map((row) => projectForCaller(access, related, row)));
    } catch (err) { next(err); }
  };

  directoryMetadata = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const raw = typeof req.query.emails === 'string' ? req.query.emails : '';
      const emails = raw.split(',').map((x) => x.trim()).filter(Boolean);
      if (emails.length > 500) throw new ValidationError('Provide up to 500 emails');
      const access = await getModuleAccess(req, 'employees');
      return this.ok(res, await this.service.getDirectoryMetadata(emails, access.global || access.hasModule, access.global ? undefined : access.branchId));
    } catch (err) { next(err); }
  };

  assetCatalog = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: z.uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid asset catalog filters', z.flattenError(query.error));
      const assetAccess = await getAssetAccess(req);
      if (assetAccess.employeeOnly) throw new ForbiddenError('Employees can only view their assigned assets');
      const access = assetAccess.employeeAccess;
      if (!access.global && !access.hasModule) throw new ForbiddenError('Employee management access is required');
      if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
      const branchId = query.data.branchId || (access.global ? null : access.branchId);
      return this.ok(res, await this.service.listAssetCatalog(branchId, access.global, assetAccess.orgScope));
    } catch (error) { next(error); }
  };

  assets = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) throw new ValidationError('Invalid employee ID');
      const assetAccess = await getAssetAccess(req);
      if (assetAccess.employeeOnly && assetAccess.employeeId !== id.data) throw new ForbiddenError('Employees can only view their assigned assets');
      const employee = await this.service.getEmployeeById(id.data);
      if (assetAccess.scopedByOrg && assetAccess.employeeId !== id.data && !canAccessEmployeeInOrg(assetAccess.orgScope, employee))
        throw new ForbiddenError('You can only view assets within your department or division');
      const access = assetAccess.employeeAccess;
      assertRecordAccess(access, { employeeId: id.data, branchId: employee.branch_id ?? null }, { allowOwn: true });
      // Super admins see everything; other roles follow their asset module permission and business-unit/org scope.
      return this.ok(res, await this.service.listEmployeeAssets(id.data, (branchId) =>
        assetAccess.isSuperAdmin || (
          !assetAccess.employeeOnly && !assetAccess.isChairperson &&
          canAccessRecord(assetAccess, { branchId }, { allowOwn: false }) &&
          canAccessEmployeeInOrg(assetAccess.orgScope, employee)
        ),
      ));
    } catch (error) { next(error); }
  };

  getById = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.uuid().safeParse(routeParam(req.params.id));
      if (!id.success) throw new ValidationError('Invalid employee ID');
      const [result, access, related] = await Promise.all([
        this.service.getEmployeeById(id.data),
        getModuleAccess(req, 'employees'),
        this.service.relatedEmployeeIds(req.user?.employeeId),
      ]);
      return this.ok(res, projectForCaller(access, related, result));
    } catch (err) {
      next(err);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await assertCanCreateEmployees(req, [req.body]);
      const result = await this.service.createEmployee(req.body);
      return this.created(res, result, 'Employee created successfully');
    } catch (err) {
      next(err);
    }
  };
}

export const employeeController = new EmployeeController();
