import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { employeeRateItemService, EmployeeRateItemService } from '../services/employee-rate-item.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

const fields = {
  name: z.string().trim().min(1).max(200),
  default_amount: z.number().min(0).max(9999999999.99).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001, 'Amount must have at most two decimal places'),
  remark: z.string().max(2000), status: z.enum(['active', 'inactive']), display_order: z.number().int().min(0).max(2147483647),
};
const createSchema = z.object(fields).strict();
const updateSchema = z.object(fields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const parseId = (value: string) => {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new ValidationError('Invalid rate item ID');
  return parsed.data;
};

export class EmployeeRateItemController extends BaseController {
  constructor(private readonly service: EmployeeRateItemService = employeeRateItemService) { super(); }

  private async authorize(req: Request, write: boolean) {
    const [employees, payroll] = await Promise.all([requireModuleAccess(req, 'employees'), requireModuleAccess(req, 'payroll')]);
    if (write && ((!employees.global && employees.branchId) || (!payroll.global && payroll.branchId))) {
      throw new ForbiddenError('Company-wide employee and payroll access is required');
    }
  }

  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      await this.authorize(req, false);
      const rows = await this.service.list();
      return this.ok(res, rows.map((row) => ({ ...row, default_amount: Number(row.default_amount ?? 0) })));
    } catch (error) { next(error); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = createSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid rate item', z.flattenError(input.error));
      await this.authorize(req, true);
      const row = await this.service.create(input.data, { name: req.user?.email || req.user!.id, role: req.user?.role || 'Staff' });
      return this.created(res, { ...row, default_amount: Number(row.default_amount ?? 0) });
    } catch (error) { next(error); }
  };

  update = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseId((req.params.id as string));
      const input = updateSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid rate item update', z.flattenError(input.error));
      await this.authorize(req, true);
      const row = await this.service.update(id, input.data, { name: req.user?.email || req.user!.id, role: req.user?.role || 'Staff' });
      return this.ok(res, { ...row, default_amount: Number(row.default_amount ?? 0) });
    } catch (error) { next(error); }
  };

  remove = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseId((req.params.id as string));
      await this.authorize(req, true);
      await this.service.remove(id, { name: req.user?.email || req.user!.id, role: req.user?.role || 'Staff' });
      return this.ok(res, { id });
    } catch (error) { next(error); }
  };
}

export const employeeRateItemController = new EmployeeRateItemController();
