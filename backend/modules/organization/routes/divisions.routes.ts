import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { asyncHandler } from '../../../utils/async-handler.js';
import { NotFoundError } from '../../../utils/http-error.js';
import {
  requireCompanyOrganizationAccess,
  parseOrganizationId,
  invalidateOrganizationReference,
  writeOrganizationAudit,
} from './shared.js';

const router = Router();

const divisionFields = {
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().max(100).nullable(),
  head_of_division_id: z.uuid().nullable(),
  head_of_division_name: z.string().trim().max(200).nullable(),
  status: z.enum(['active', 'disabled']),
};
const createDivisionSchema = z.object(divisionFields).strict();
const updateDivisionSchema = z.object(divisionFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide a field to update');

router.post('/divisions', validateBody(createDivisionSchema), asyncHandler(async (req, res) => {
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof createDivisionSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const item = await tx.divisions.create({ data: {
      name: input.name, code: input.code, head_of_division_id: input.head_of_division_id,
      head_of_division_name: input.head_of_division_name, status: input.status, branch_id: null,
    } });
    await writeOrganizationAudit(tx, req, {
      action: 'created',
      entityType: 'division',
      entityId: item.id,
      description: 'Created division',
    });
    return item;
  });

  invalidateOrganizationReference('divisions');
  return res.status(201).json({ success: true, data: row });
}));

router.put('/divisions/:id', validateBody(updateDivisionSchema), asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof updateDivisionSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const result = await tx.divisions.updateMany({ where: { id, deleted_at: null }, data: {
      name: input.name, code: input.code, head_of_division_id: input.head_of_division_id,
      head_of_division_name: input.head_of_division_name, status: input.status, updated_at: new Date(),
    } });
    if (!result.count) throw new NotFoundError('Division not found');
    await writeOrganizationAudit(tx, req, {
      action: 'updated',
      entityType: 'division',
      entityId: id,
      description: 'Updated division',
    });
    return tx.divisions.findUniqueOrThrow({ where: { id } });
  });

  invalidateOrganizationReference('divisions');
  return res.json({ success: true, data: row });
}));

router.delete('/divisions/:id', asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  await prisma.$transaction(async (tx) => {
    const result = await tx.divisions.updateMany({
      where: { id, deleted_at: null },
      data: {
        deleted_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (!result.count) {
      const alreadyExists = await tx.divisions.findUnique({ where: { id }, select: { id: true } });
      if (alreadyExists) return;
      throw new NotFoundError('Division not found');
    }
    await writeOrganizationAudit(tx, req, {
      action: 'deleted',
      entityType: 'division',
      entityId: id,
      description: 'Deleted division',
    });
  });

  invalidateOrganizationReference('divisions');
  return res.json({ success: true, data: { id } });
}));

export const divisionsRoutes = router;
