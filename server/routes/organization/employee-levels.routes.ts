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

const employeeLevelSchema = z.object({
  name: z.string().trim().min(1).max(200),
  remark: z.string().trim().max(2000).nullable(),
  status: z.enum(['active', 'disabled']),
  sort_order: z.number().int().min(0).max(100000),
}).strict();
const createEmployeeLevelSchema = employeeLevelSchema;
const updateEmployeeLevelSchema = employeeLevelSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide a field to update');

router.post('/employee-levels', validateBody(createEmployeeLevelSchema), asyncHandler(async (req, res) => {
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof createEmployeeLevelSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const item = await tx.employee_levels.create({
      data: {
        name: input.name,
        remark: input.remark,
        status: input.status,
        sort_order: input.sort_order,
        branch_id: null,
      },
    });
    await writeOrganizationAudit(tx, req, {
      action: 'created',
      entityType: 'employee_level',
      entityId: item.id,
      description: 'Created employee level',
    });
    return item;
  });

  invalidateOrganizationReference('employee-levels');
  return res.status(201).json({ success: true, data: row });
}));

router.patch('/employee-levels/:id', validateBody(updateEmployeeLevelSchema), asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof updateEmployeeLevelSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const result = await tx.employee_levels.updateMany({
      where: { id, deleted_at: null },
      data: {
        name: input.name,
        remark: input.remark,
        status: input.status,
        sort_order: input.sort_order,
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Employee level not found');
    await writeOrganizationAudit(tx, req, {
      action: 'updated',
      entityType: 'employee_level',
      entityId: id,
      description: 'Updated employee level',
    });
    return tx.employee_levels.findUniqueOrThrow({ where: { id } });
  });

  invalidateOrganizationReference('employee-levels');
  return res.json({ success: true, data: row });
}));

router.delete('/employee-levels/:id', asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  await prisma.$transaction(async (tx) => {
    const result = await tx.employee_levels.updateMany({
      where: { id, deleted_at: null },
      data: {
        deleted_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Employee level not found');
    await writeOrganizationAudit(tx, req, {
      action: 'deleted',
      entityType: 'employee_level',
      entityId: id,
      description: 'Deleted employee level',
    });
  });

  invalidateOrganizationReference('employee-levels');
  return res.json({ success: true, data: { id } });
}));

export const employeeLevelsRoutes = router;
