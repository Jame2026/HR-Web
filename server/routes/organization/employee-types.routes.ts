import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { validateBody } from '../../middleware/validation.middleware.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { NotFoundError } from '../../utils/http-error.js';
import {
  requireCompanyOrganizationAccess,
  parseOrganizationId,
  invalidateOrganizationReference,
  writeOrganizationAudit,
} from './shared.js';

const router = Router();

const employeeTypeSchema = z.object({
  name: z.string().trim().min(1).max(200),
  status: z.enum(['active', 'disabled']),
  sort_order: z.number().int().min(0).max(100000),
}).strict();
const createEmployeeTypeSchema = employeeTypeSchema;
const updateEmployeeTypeSchema = employeeTypeSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide a field to update');

router.post('/employee-types', validateBody(createEmployeeTypeSchema), asyncHandler(async (req, res) => {
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof createEmployeeTypeSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const item = await tx.employee_types.create({
      data: {
        name: input.name,
        status: input.status,
        sort_order: input.sort_order,
        branch_id: null,
      },
    });
    await writeOrganizationAudit(tx, req, {
      action: 'created',
      entityType: 'employee_type',
      entityId: item.id,
      description: 'Created employee type',
    });
    return item;
  });

  invalidateOrganizationReference('employee-types');
  return res.status(201).json({ success: true, data: row });
}));

router.patch('/employee-types/:id', validateBody(updateEmployeeTypeSchema), asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof updateEmployeeTypeSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const result = await tx.employee_types.updateMany({
      where: { id, deleted_at: null },
      data: {
        name: input.name,
        status: input.status,
        sort_order: input.sort_order,
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Employee type not found');
    await writeOrganizationAudit(tx, req, {
      action: 'updated',
      entityType: 'employee_type',
      entityId: id,
      description: 'Updated employee type',
    });
    return tx.employee_types.findUniqueOrThrow({ where: { id } });
  });

  invalidateOrganizationReference('employee-types');
  return res.json({ success: true, data: row });
}));

router.delete('/employee-types/:id', asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  await prisma.$transaction(async (tx) => {
    const result = await tx.employee_types.updateMany({
      where: { id, deleted_at: null },
      data: {
        deleted_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Employee type not found');
    await writeOrganizationAudit(tx, req, {
      action: 'deleted',
      entityType: 'employee_type',
      entityId: id,
      description: 'Deleted employee type',
    });
  });

  invalidateOrganizationReference('employee-types');
  return res.json({ success: true, data: { id } });
}));

export const employeeTypesRoutes = router;
