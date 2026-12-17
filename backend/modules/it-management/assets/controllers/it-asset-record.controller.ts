import { validateRecordFiles } from '../services/asset-files.js';
import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { ConflictError, ValidationError } from '../../../../utils/http-error.js';
import { assignmentFields, verificationNotesSchema } from '../../validators/asset-assignment.validator.js';
import { assetAttachmentsSchema } from '../../validators/it-asset.validator.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { deleteAssetRecord, updateAssetRecord } from '../services/asset-record-mutations.js';

export const assetRecordQuerySchema = z.object({
    part: z.enum(['assignment', 'return']).default('assignment'),
}).strict();

export const updateAssetRecordSchema = z.object({
    expected_revision: z.uuid(),
    date: z.iso.date().optional(),
    remark: z.string().trim().max(2000).optional(),
    return_note: verificationNotesSchema.optional(),
    assign_note: verificationNotesSchema.optional(),
    attachments: assetAttachmentsSchema.optional(),
    /**
     * A different employee or asset replaces the handover instead of correcting it.
     */
    employee_id: z.uuid().optional(),
    asset_id: z.uuid().optional(),
    assign_for: assignmentFields.assign_for.optional(),
    to_date_never: z.boolean().optional(),
    to_date: z.iso.date().nullable().optional(),
}).strict().refine(value => Object.keys(value).some(key => key !== 'expected_revision'));

export const deleteAssetRecordSchema = z.object({
    expected_revision: z.uuid(),
    force: z.boolean().optional(),
}).strict();

export type UpdateAssetRecordInput = z.infer<typeof updateAssetRecordSchema>;
export type DeleteAssetRecordInput = z.infer<typeof deleteAssetRecordSchema>;
export type AssetRecordPart = z.infer<typeof assetRecordQuerySchema>['part'];

/**
 * Validates an asset-record request and delegates to the update or delete service.
 * Maps transaction conflicts to a response that asks the caller to refresh.
 */
export async function changeAssetRecord(req: Request, res: Response, next: NextFunction) {
    try {
        const assignmentId = z.uuid().parse(req.params.id);
        const { part } = assetRecordQuerySchema.parse(req.query);
        const schema = req.method === 'DELETE' ? deleteAssetRecordSchema : updateAssetRecordSchema;
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) throw new ValidationError('Invalid asset record request', parsed.error.flatten());
        const access = await requireAssetManagement(req);
        const context = {
            assignmentId, part, access, actor: req.user?.email || req.user!.id,
            validateFiles: (assetId: string, files: UpdateAssetRecordInput['attachments'], previous: unknown) =>
                validateRecordFiles(req, 'assignments', assetId, files, previous),
        };
        const data = req.method === 'DELETE'
            ? await deleteAssetRecord(context, parsed.data)
            : await updateAssetRecord(context, parsed.data);
        res.json({ success: true, data });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
            return next(new ConflictError('Record changed. Refresh and try again'));
        next(error);
    }
}
