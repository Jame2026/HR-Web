import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { assetCategoryId } from '../services/asset-category-membership.js';
import { readTaggingSettings, taggingSettingsKey, taggingSettingsSchema } from '../services/asset-tagging.js';

const category = z
    .object({
        id: z.string().min(1).max(100),
        name: z.string().trim().min(1).max(255),
        subType: z.string().max(255),
        trackingBadges: z.array(z.string().max(100)).max(20),
        keywords: z.array(z.string().max(255)).max(50),
        tag: z.string().max(100).optional(),
        status: z.enum(['Active', 'Inactive']).optional(),
        manageQuantity: z.boolean().optional(),
        allowRequest: z.boolean().optional(),
        trackSerialNumber: z.boolean().optional(),
        trackWarranty: z.boolean().optional(),
        trackTagging: z.boolean().optional(),
        serialNumber: z.string().max(255).optional(),
        sellerName: z.string().max(255).optional(),
        invoiceRef: z.string().max(255).optional(),
        serialNumbersList: z.array(z.string().max(255)).max(1000).optional(),
        imageUrl: z.string().nullable().optional(),
        attachments: z
            .array(
                z.object({
                    name: z.string(),
                    url: z.string(),
                    size: z.number().optional(),
                    type: z.string().optional(),
                }),
            )
            .max(100)
            .optional(),
    })
    .strict();
const writeSchema = z
    .object({
        branch_id: z.uuid(),
        version: z.string().nullable(),
        categories: z.array(category).max(500),
        tagging: z.object({ version: z.string().nullable(), settings: taggingSettingsSchema }).strict().optional(),
    })
    .strict()
    .refine(
        (input) =>
            new Set(input.categories.map((item) => item.id)).size === input.categories.length &&
            new Set(input.categories.map((item) => item.name.toLowerCase())).size === input.categories.length,
        { message: 'Category names and IDs must be unique' },
    );

export async function assetCategories(req: Request, res: Response, next: NextFunction) {
    try {
        const write = req.method === 'PUT';
        const parsed = write
            ? writeSchema.safeParse(req.body)
            : z.object({ branchId: z.uuid() }).strict().safeParse(req.query);
        if (!parsed.success) throw new ValidationError('Invalid asset categories request', parsed.error.flatten());
        const input = parsed.data;
        const branchId = 'branch_id' in input ? input.branch_id : input.branchId;
        const access = await requireAssetManagement(req);
        if (!canAccessRecord(access, { branchId }, { allowOwn: false })) throw new ForbiddenError();
        const key = `it_asset_categories:${branchId}`;
        const result = await prisma.$transaction(
            async (tx) => {
                const current = await tx.system_settings.findUnique({ where: { key } });
                const config = current?.value ? JSON.parse(current.value) : { version: null, categories: null };
                if (!('categories' in input)) return config;
                if (config.version !== input.version)
                    throw new ConflictError('Categories changed. Reload before saving');
                if (input.tagging) {
                    const tagging = await readTaggingSettings(tx, branchId);
                    if (tagging.version !== input.tagging.version)
                        throw new ConflictError('Asset settings changed. Reload before saving');
                    const taggingKey = taggingSettingsKey(branchId);
                    const taggingValue = JSON.stringify({ version: randomUUID(), settings: input.tagging.settings });
                    await tx.system_settings.upsert({
                        where: { key: taggingKey },
                        create: { key: taggingKey, value: taggingValue, type: 'json' },
                        update: { value: taggingValue, updated_at: new Date() },
                    });
                }
                const previous = (config.categories ?? []) as Array<{ id: string; name: string }>;
                const assets = await tx.it_assets.findMany({
                    where: { branch_id: branchId },
                    select: { id: true, category: true, type: true, deleted_at: true },
                });
                // Match by stable category ID and snapshot asset IDs before renaming, including name swaps.
                for (const category of previous) {
                    const replacement = input.categories.find((item) => item.id === category.id);
                    const matching = assets.filter((asset) => assetCategoryId(asset, previous) === category.id);
                    if (!replacement && matching.some((asset) => !asset.deleted_at)) {
                        throw new ConflictError(
                            'This category contains assets. Move them to another category before deleting it',
                        );
                    }
                    if (replacement && replacement.name !== category.name && matching.length) {
                        await tx.it_assets.updateMany({
                            where: { id: { in: matching.map((asset) => asset.id) }, branch_id: branchId },
                            data: { category: replacement.name },
                        });
                    }
                }
                const updated = { version: randomUUID(), categories: input.categories };
                const value = JSON.stringify(updated);
                if (current) {
                    const saved = await tx.system_settings.updateMany({
                        where: { key, value: current.value },
                        data: { value, updated_at: new Date() },
                    });
                    if (saved.count !== 1) throw new ConflictError('Categories changed. Reload before saving');
                } else {
                    await tx.system_settings.create({ data: { key, value, type: 'json' } });
                }
                return updated;
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        res.json({ success: true, data: result });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
            return next(new ConflictError('Categories changed. Reload before saving'));
        }
        next(error);
    }
}
