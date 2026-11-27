import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

const categoryType = z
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
        types: z.array(categoryType).max(500),
    })
    .strict()
    .refine(
        (input) =>
            new Set(input.types.map((item) => item.id)).size === input.types.length &&
            new Set(input.types.map((item) => item.name.toLowerCase())).size === input.types.length,
        { message: 'Category type names and IDs must be unique' },
    );

export async function assetCategoryTypes(req: Request, res: Response, next: NextFunction) {
    try {
        const write = req.method === 'PUT';
        const parsed = write
            ? writeSchema.safeParse(req.body)
            : z.object({ branchId: z.uuid() }).strict().safeParse(req.query);
        if (!parsed.success) throw new ValidationError('Invalid asset category types request', parsed.error.flatten());
        const input = parsed.data;
        const branchId = 'branch_id' in input ? input.branch_id : input.branchId;
        const access = await requireAssetManagement(req);
        if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
        const key = `it_asset_category_types:${branchId}`;
        const result = await prisma.$transaction(async (tx) => {
            const current = await tx.system_settings.findUnique({ where: { key } });
            const config = current?.value ? JSON.parse(current.value) : { version: null, types: [] };
            if (!('types' in input)) return config;
            if (config.version !== input.version)
                throw new ConflictError('Category types changed. Reload before saving');
            const updated = { version: randomUUID(), types: input.types };
            const value = JSON.stringify(updated);
            if (current) {
                const saved = await tx.system_settings.updateMany({
                    where: { key, value: current.value },
                    data: { value, updated_at: new Date() },
                });
                if (saved.count !== 1) throw new ConflictError('Category types changed. Reload before saving');
            } else {
                await tx.system_settings.create({ data: { key, value, type: 'json' } });
            }
            return updated;
        });
        res.json({ success: true, data: result });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            return next(new ConflictError('Category types changed. Reload before saving'));
        }
        next(error);
    }
}
