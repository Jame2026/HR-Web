import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

const condition = z
    .object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1).max(100),
        remark: z.string().max(1000).optional(),
        status: z.enum(['Active', 'Inactive']),
    })
    .strict();
const writeSchema = z
    .object({
        branch_id: z.uuid(),
        version: z.string().nullable(),
        conditions: z.array(condition).max(500),
    })
    .strict()
    .refine(
        (input) =>
            new Set(input.conditions.map((item) => item.id)).size === input.conditions.length &&
            new Set(input.conditions.map((item) => item.name.toLowerCase())).size === input.conditions.length,
        { message: 'Condition names and IDs must be unique' },
    );

export async function assetConditions(req: Request, res: Response, next: NextFunction) {
    try {
        const write = req.method === 'PUT';
        const parsed = write
            ? writeSchema.safeParse(req.body)
            : z.object({ branchId: z.uuid() }).strict().safeParse(req.query);
        if (!parsed.success) throw new ValidationError('Invalid asset conditions request', parsed.error.flatten());
        const input = parsed.data;
        const branchId = 'branch_id' in input ? input.branch_id : input.branchId;
        const access = await requireAssetManagement(req);
        if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
        const key = `it_asset_conditions:${branchId}`;
        const result = await prisma.$transaction(async (tx) => {
            const current = await tx.system_settings.findUnique({ where: { key } });
            const config = current?.value ? JSON.parse(current.value) : { version: null, conditions: [] };
            if (!('conditions' in input)) return config;
            if (config.version !== input.version) throw new ConflictError('Conditions changed. Reload before saving');
            const updated = { version: randomUUID(), conditions: input.conditions };
            const value = JSON.stringify(updated);
            if (current) {
                const saved = await tx.system_settings.updateMany({
                    where: { key, value: current.value },
                    data: { value, updated_at: new Date() },
                });
                if (saved.count !== 1) throw new ConflictError('Conditions changed. Reload before saving');
            } else {
                await tx.system_settings.create({ data: { key, value, type: 'json' } });
            }
            return updated;
        });
        res.json({ success: true, data: result });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return next(new ConflictError('Conditions changed. Reload before saving'));
        }
        next(error);
    }
}
