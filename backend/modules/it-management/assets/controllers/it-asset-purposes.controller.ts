import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

const purpose = z
    .object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1).max(255),
        remark: z.string().max(1000).optional(),
        status: z.enum(['Active', 'Inactive']),
    })
    .strict();
const writeSchema = z
    .object({
        branch_id: z.uuid(),
        version: z.string().nullable(),
        purposes: z.array(purpose).max(500),
    })
    .strict()
    .refine(
        (input) =>
            new Set(input.purposes.map((item) => item.id)).size === input.purposes.length &&
            new Set(input.purposes.map((item) => item.name.toLowerCase())).size === input.purposes.length,
        { message: 'Use For names and IDs must be unique' },
    );

export async function assetPurposes(req: Request, res: Response, next: NextFunction) {
    try {
        const input =
            req.method === 'PUT'
                ? writeSchema.parse(req.body)
                : z.object({ branchId: z.uuid() }).strict().parse(req.query);
        const branchId = 'branch_id' in input ? input.branch_id : input.branchId;
        const access = await requireAssetManagement(req);
        if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
        const key = `it_asset_purposes:${branchId}`;
        const result = await prisma.$transaction(
            async (tx) => {
                const current = await tx.system_settings.findUnique({ where: { key } });
                const config = current?.value ? JSON.parse(current.value) : { version: null, purposes: [] };
                if (!('purposes' in input)) return config;
                if (config.version !== input.version)
                    throw new ConflictError('Use For options changed. Reload before saving');
                const updated = { version: randomUUID(), purposes: input.purposes };
                const value = JSON.stringify(updated);
                if (current) {
                    const saved = await tx.system_settings.updateMany({
                        where: { key, value: current.value },
                        data: { value, updated_at: new Date() },
                    });
                    if (saved.count !== 1) throw new ConflictError('Use For options changed. Reload before saving');
                } else {
                    await tx.system_settings.create({ data: { key, value, type: 'json' } });
                }
                return updated;
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        res.json({ success: true, data: result });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code))
            return next(new ConflictError('Use For options changed. Reload before saving'));
        next(error instanceof z.ZodError ? new ValidationError('Invalid Use For settings', error.flatten()) : error);
    }
}
