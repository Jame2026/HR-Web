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

const positionFields = {
  name: z.string().trim().min(1).max(200),
  tax_position: z.string().trim().max(200).nullable(),
  status: z.enum(['active', 'disabled']),
  sort_order: z.number().int().min(0).max(100000),
};
const createPositionSchema = z.object(positionFields).strict();
const updatePositionSchema = z.object(positionFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const importPositionsSchema = z.object({ positions: z.array(createPositionSchema).min(1).max(100) }).strict();
const bulkDeletePositionsSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).strict();

router.post('/positions', validateBody(createPositionSchema), asyncHandler(async (req, res) => {
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof createPositionSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const item = await tx.positions.create({
      data: {
        ...input,
        branch_id: null,
      },
    });
    await writeOrganizationAudit(tx, req, {
      action: 'created',
      entityType: 'position',
      entityId: item.id,
      description: 'Created position',
    });
    return item;
  });

  invalidateOrganizationReference('positions');
  return res.status(201).json({ success: true, data: row });
}));

router.post('/positions/bulk', validateBody(importPositionsSchema), asyncHandler(async (req, res) => {
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof importPositionsSchema> = req.body;

  const rows = await prisma.$transaction(async (tx) => {
    const created = [];
    for (const position of input.positions) {
      const item = await tx.positions.create({
        data: {
          ...position,
          branch_id: null,
        },
      });
      created.push(item);
      await writeOrganizationAudit(tx, req, {
        action: 'created',
        entityType: 'position',
        entityId: item.id,
        description: 'Imported position',
      });
    }
    return created;
  });

  invalidateOrganizationReference('positions');
  return res.status(201).json({ success: true, data: rows });
}));

router.patch('/positions/:id', validateBody(updatePositionSchema), asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof updatePositionSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const result = await tx.positions.updateMany({
      where: { id, deleted_at: null },
      data: {
        ...input,
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Position not found');
    await writeOrganizationAudit(tx, req, {
      action: 'updated',
      entityType: 'position',
      entityId: id,
      description: 'Updated position',
    });
    return tx.positions.findUniqueOrThrow({ where: { id } });
  });

  invalidateOrganizationReference('positions');
  return res.json({ success: true, data: row });
}));

router.post('/positions/bulk-delete', validateBody(bulkDeletePositionsSchema), asyncHandler(async (req, res) => {
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof bulkDeletePositionsSchema> = req.body;
  const ids = [...new Set<string>(input.ids)];
  const deletedAt = new Date();
  const rows = await prisma.$transaction(async (tx) => {
    const existing = await tx.positions.findMany({ where: { id: { in: ids }, deleted_at: null }, select: { id: true } });
    if (existing.length !== ids.length) throw new NotFoundError('One or more positions were not found');
    await tx.positions.updateMany({ where: { id: { in: ids }, deleted_at: null }, data: { deleted_at: deletedAt, updated_at: deletedAt } });
    for (const item of existing) {
      await writeOrganizationAudit(tx, req, {
        action: 'deleted',
        entityType: 'position',
        entityId: item.id,
        description: 'Deleted position',
      });
    }
    return existing.map(({ id }) => id);
  });

  invalidateOrganizationReference('positions');
  return res.json({ success: true, data: { ids: rows } });
}));

router.delete('/positions/:id', asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  await prisma.$transaction(async (tx) => {
    const result = await tx.positions.updateMany({
      where: { id, deleted_at: null },
      data: {
        deleted_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Position not found');
    await writeOrganizationAudit(tx, req, {
      action: 'deleted',
      entityType: 'position',
      entityId: id,
      description: 'Deleted position',
    });
  });

  invalidateOrganizationReference('positions');
  return res.json({ success: true, data: { id } });
}));

export const positionsRoutes = router;
