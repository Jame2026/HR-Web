import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { validateBody } from '../../middleware/validation.middleware.js';
import { asyncHandler } from '../../utils/async-handler.js';
import { NotFoundError, ValidationError } from '../../utils/http-error.js';
import {
  requireCompanyOrganizationAccess,
  parseOrganizationId,
  invalidateOrganizationReference,
  writeOrganizationAudit,
} from './shared.js';

const router = Router();

const departmentFields = {
  name: z.string().trim().min(1).max(200),
  parent_department_id: z.string().uuid().nullable(),
  parent_department_name: z.string().trim().max(200).nullable(),
  head_of_department_id: z.string().uuid().nullable(),
  head_of_department_name: z.string().trim().max(200).nullable(),
  sort_order: z.number().int().min(0).max(100000),
  status: z.enum(['active', 'disabled']),
};
const createDepartmentSchema = z.object(departmentFields).strict();
const updateDepartmentSchema = z.object(departmentFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide a field to update');

function validateDepartmentParent(parentId: string | null | undefined, id?: string) {
  if (parentId && parentId === id) throw new ValidationError('A department cannot be its own parent');
}

router.post('/departments', validateBody(createDepartmentSchema), asyncHandler(async (req, res) => {
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof createDepartmentSchema> = req.body;
  validateDepartmentParent(input.parent_department_id);
  const row = await prisma.$transaction(async (tx) => {
    const item = await tx.departments.create({
      data: {
        ...input,
        branch_id: null,
      },
    });
    await writeOrganizationAudit(tx, req, {
      action: 'created',
      entityType: 'department',
      entityId: item.id,
      description: 'Created department',
    });
    return item;
  });

  invalidateOrganizationReference('departments');
  return res.status(201).json({ success: true, data: row });
}));

router.patch('/departments/:id', validateBody(updateDepartmentSchema), asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof updateDepartmentSchema> = req.body;
  validateDepartmentParent(input.parent_department_id, id);
  const row = await prisma.$transaction(async (tx) => {
    const result = await tx.departments.updateMany({
      where: { id, deleted_at: null },
      data: {
        ...input,
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Department not found');
    await writeOrganizationAudit(tx, req, {
      action: 'updated',
      entityType: 'department',
      entityId: id,
      description: 'Updated department',
    });
    return tx.departments.findUniqueOrThrow({ where: { id } });
  });

  invalidateOrganizationReference('departments');
  return res.json({ success: true, data: row });
}));

router.delete('/departments/:id', asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  await prisma.$transaction(async (tx) => {
    const result = await tx.departments.updateMany({
      where: { id, deleted_at: null },
      data: {
        deleted_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Department not found');
    await writeOrganizationAudit(tx, req, {
      action: 'deleted',
      entityType: 'department',
      entityId: id,
      description: 'Deleted department',
    });
  });

  invalidateOrganizationReference('departments');
  return res.json({ success: true, data: { id } });
}));

export const departmentsRoutes = router;
