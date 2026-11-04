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

const contractTypeSchema = z.object({
  name: z.string().trim().min(1).max(200),
  term: z.enum(['None', 'Probation', 'FDC', 'UDC']),
  period_months: z.number().int().min(0).max(2147483647).nullable(),
  alert_days_before: z.number().int().min(0).max(2147483647),
  status: z.enum(['active', 'disabled']),
  sort_order: z.number().int().min(0).max(100000),
}).strict();
const createContractTypeSchema = contractTypeSchema;
const updateContractTypeSchema = contractTypeSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide a field to update');

router.post('/contract-types', validateBody(createContractTypeSchema), asyncHandler(async (req, res) => {
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof createContractTypeSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const item = await tx.contract_types.create({
      data: {
        name: input.name,
        term: input.term,
        period_months: input.period_months,
        alert_days_before: input.alert_days_before,
        status: input.status,
        sort_order: input.sort_order,
        branch_id: null,
      },
    });
    await writeOrganizationAudit(tx, req, {
      action: 'created',
      entityType: 'contract_type',
      entityId: item.id,
      description: 'Created contract type',
    });
    return item;
  });

  invalidateOrganizationReference('contract-types');
  return res.status(201).json({ success: true, data: row });
}));

router.patch('/contract-types/:id', validateBody(updateContractTypeSchema), asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  const input: z.infer<typeof updateContractTypeSchema> = req.body;

  const row = await prisma.$transaction(async (tx) => {
    const result = await tx.contract_types.updateMany({
      where: { id, deleted_at: null },
      data: {
        name: input.name,
        term: input.term,
        period_months: input.period_months,
        alert_days_before: input.alert_days_before,
        status: input.status,
        sort_order: input.sort_order,
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Contract type not found');
    await writeOrganizationAudit(tx, req, {
      action: 'updated',
      entityType: 'contract_type',
      entityId: id,
      description: 'Updated contract type',
    });
    return tx.contract_types.findUniqueOrThrow({ where: { id } });
  });

  invalidateOrganizationReference('contract-types');
  return res.json({ success: true, data: row });
}));

router.delete('/contract-types/:id', asyncHandler(async (req, res) => {
  const id = parseOrganizationId(req.params.id);
  await requireCompanyOrganizationAccess(req);
  await prisma.$transaction(async (tx) => {
    const result = await tx.contract_types.updateMany({
      where: { id, deleted_at: null },
      data: {
        deleted_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (!result.count) throw new NotFoundError('Contract type not found');
    await writeOrganizationAudit(tx, req, {
      action: 'deleted',
      entityType: 'contract_type',
      entityId: id,
      description: 'Deleted contract type',
    });
  });

  invalidateOrganizationReference('contract-types');
  return res.json({ success: true, data: { id } });
}));

export const contractTypesRoutes = router;
