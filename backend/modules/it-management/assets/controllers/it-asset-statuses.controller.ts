import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { requireAssetRead, requireAssetSettingsWrite } from '../services/it-asset-access.js';

export const assetStatusInput = z
    .object({
        name: z.string().trim().min(1).max(100),
        system_state: z.enum(['inventory', 'active', 'maintenance', 'retired']),
        color: z.union([
            z.enum(['blue', 'green', 'amber', 'red', 'purple', 'slate']),
            z.string().regex(/^#[0-9a-fA-F]{6}$/),
        ]),
        is_active: z.boolean(),
    })
    .strict();
export const assetStatusUpdateInput = assetStatusInput.extend({ version: z.number().int().positive() });
const deleteInput = z.object({ version: z.coerce.number().int().positive() }).strict();

/**
 * Lists status definitions or applies an authorized, version-checked status change.
 */
export async function assetStatuses(req: Request, res: Response, next: NextFunction) {
    try {
        if (req.method === 'GET') {
            await requireAssetRead(req);
            const items = await prisma.it_asset_statuses.findMany({
                orderBy: [{ is_system: 'desc' }, { name: 'asc' }],
            });
            return res.json({ success: true, data: items });
        }
        await requireAssetSettingsWrite(req);
        const deleting = req.method === 'DELETE';
        const creating = req.method === 'POST';
        const id = creating ? null : z.uuid().parse(req.params.id);
        const input = creating
            ? assetStatusInput.parse(req.body)
            : deleting
            ? deleteInput.parse(req.query)
            : assetStatusUpdateInput.parse(req.body);
        /**
         * Applies a status definition change while protecting its version and inventory references.
         */
        const saveAssetStatus = async (tx: Prisma.TransactionClient) => {
            if (id)
                await tx.$queryRaw`SELECT id FROM public.it_asset_statuses WHERE id = ${id}::uuid FOR UPDATE`;
            const current = id ? await tx.it_asset_statuses.findUnique({ where: { id } }) : null;
            if (id && !current) throw new NotFoundError('Asset status not found');
            if (current && 'version' in input && current.version !== input.version)
                throw new ConflictError('Asset status changed. Reload before saving');
            if (deleting) {
                if (current!.is_system) throw new ValidationError('System statuses cannot be deleted');
                if (await tx.it_assets.count({ where: { asset_status_id: id! } }))
                    throw new ConflictError('This status is used by assets. Deactivate it instead');
                await tx.it_asset_statuses.delete({ where: { id: id! } });
            } else {
                const values = assetStatusInput.strip().parse(req.body);
                if (current?.is_system && (!values.is_active || values.system_state !== current.system_state))
                    throw new ValidationError(
                        'System statuses must remain active and keep their system state'
                    );
                if (!current?.is_system && values.system_state === 'active')
                    throw new ValidationError('Assigned status is controlled by the assignment workflow');
                if (
                    current &&
                    values.system_state !== current.system_state &&
                    (await tx.it_assets.count({ where: { asset_status_id: id! } }))
                )
                    throw new ConflictError('The system state of a status used by assets cannot be changed');
                const saved = current
                    ? await tx.it_asset_statuses.update({
                          where: { id: id! },
                          data: { ...values, version: { increment: 1 } },
                      })
                    : await tx.it_asset_statuses.create({ data: values });
                await tx.audit_logs.create({
                    data: {
                        module: 'it',
                        entity_type: 'asset_status',
                        entity_id: saved.id,
                        action: creating ? 'Created' : 'Updated',
                        actor_name: req.user?.email || req.user!.id,
                        metadata: {
                            before: current
                                ? {
                                      name: current.name,
                                      system_state: current.system_state,
                                      color: current.color,
                                      is_active: current.is_active,
                                  }
                                : null,
                            after: values,
                        },
                    },
                });
                return saved;
            }
            await tx.audit_logs.create({
                data: {
                    module: 'it',
                    entity_type: 'asset_status',
                    entity_id: id!,
                    action: 'Deleted',
                    actor_name: req.user?.email || req.user!.id,
                    metadata: {
                        name: current!.name,
                        system_state: current!.system_state,
                        color: current!.color,
                    },
                },
            });
            return { id };
        };

        const result = await prisma.$transaction(saveAssetStatus);
        res.status(creating ? 201 : 200).json({ success: true, data: result });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
            if (error.code === 'P2002')
                return next(new ConflictError('An asset status with this name already exists'));
            if (error.code === 'P2003')
                return next(new ConflictError('This status is used by assets. Deactivate it instead'));
            if (error.code === 'P2034')
                return next(new ConflictError('Asset statuses changed. Reload and try again'));
        }
        next(
            error instanceof z.ZodError ? new ValidationError('Invalid asset status', error.flatten()) : error
        );
    }
}
