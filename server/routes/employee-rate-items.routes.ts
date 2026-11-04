<<<<<<< HEAD
import { Router } from 'express';
import { employeeRateItemController } from '../controllers/employee-rate-item.controller.js';

const router = Router();
router.get('/rate-items', employeeRateItemController.list);
router.post('/rate-items', employeeRateItemController.create);
router.patch('/rate-items/:id', employeeRateItemController.update);
router.delete('/rate-items/:id', employeeRateItemController.remove);
=======
import { routeParam } from '../utils/route-param.js';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';

const router = Router();
const fields = {
  name: z.string().trim().min(1).max(200),
  default_amount: z.number().finite().min(0).max(9999999999.99).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001, 'Amount must have at most two decimal places'),
  remark: z.string().max(2000),
  status: z.enum(['active', 'inactive']),
  display_order: z.number().int().min(0).max(2147483647),
};
const createSchema = z.object(fields).strict();
const updateSchema = z.object(fields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');

async function authorize(req: Request, write: boolean) {
  const [employees, payroll] = await Promise.all([requireModuleAccess(req, 'employees'), requireModuleAccess(req, 'payroll')]);
  if (write && ((!employees.global && employees.branchId) || (!payroll.global && payroll.branchId))) {
    throw new ForbiddenError('Company-wide employee and payroll access is required');
  }
}

const parseId = (id: string) => {
  if (!z.string().uuid().safeParse(id).success) throw new ValidationError('Invalid rate item ID');
  return id;
};

router.get('/rate-items', async (req, res, next) => {
  try {
    await authorize(req, false);
    const rows = await prisma.employee_rate_items.findMany({ orderBy: [{ display_order: 'asc' }, { name: 'asc' }] });
    return res.json({ success: true, data: rows.map((row) => ({ ...row, default_amount: Number(row.default_amount ?? 0) })) });
  } catch (error) { next(error); }
});

router.post('/rate-items', validateBody(createSchema), async (req, res, next) => {
  try {
    await authorize(req, true);
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.employee_rate_items.create({ data: {
        name: req.body.name, default_amount: req.body.default_amount, remark: req.body.remark,
        status: req.body.status, display_order: req.body.display_order,
      } });
      await tx.audit_logs.create({ data: { module: 'employees', action: 'created', entity_type: 'employee_rate_item', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Created employee rate item' } });
      return item;
    });
    return res.status(201).json({ success: true, data: { ...row, default_amount: Number(row.default_amount ?? 0) } });
  } catch (error) { next(error); }
});

router.patch('/rate-items/:id', validateBody(updateSchema), async (req, res, next) => {
  try {
    const id = parseId(routeParam(req.params.id));
    await authorize(req, true);
    const row = await prisma.$transaction(async (tx) => {
      if (!await tx.employee_rate_items.findUnique({ where: { id }, select: { id: true } })) throw new NotFoundError('Rate item not found');
      const item = await tx.employee_rate_items.update({ where: { id }, data: {
        name: req.body.name, default_amount: req.body.default_amount, remark: req.body.remark,
        status: req.body.status, display_order: req.body.display_order, updated_at: new Date(),
      } });
      await tx.audit_logs.create({ data: { module: 'employees', action: 'updated', entity_type: 'employee_rate_item', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Updated employee rate item' } });
      return item;
    });
    return res.json({ success: true, data: { ...row, default_amount: Number(row.default_amount ?? 0) } });
  } catch (error) { next(error); }
});

router.delete('/rate-items/:id', async (req, res, next) => {
  try {
    const id = parseId(routeParam(req.params.id));
    await authorize(req, true);
    await prisma.$transaction(async (tx) => {
      const deleted = await tx.employee_rate_items.deleteMany({ where: { id } });
      if (!deleted.count) throw new NotFoundError('Rate item not found');
      await tx.audit_logs.create({ data: { module: 'employees', action: 'deleted', entity_type: 'employee_rate_item', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted employee rate item' } });
    });
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0

export const employeeRateItemRoutes = router;
