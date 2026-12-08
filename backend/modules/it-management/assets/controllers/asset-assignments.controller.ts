import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import {
    ForbiddenError,
    NotFoundError,
    ValidationError,
    ConflictError,
} from '../../../../utils/http-error.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { getAssetAccess, requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessAssetInOrg } from '../services/asset-org-scope.js';
import {
    assertAssignmentReadAccess,
    getAuthorizedAssignments,
} from '../services/asset-assignment-queries.js';
import { itAssetService } from '../services/it-asset.service.js';
import { assetHandoversController } from './asset-handovers.controller.js';
import { returnAssignmentSchema } from '../../validators/asset-assignment.validator.js';

const querySchema = z
    .object({
        scope: z.enum(['management', 'mine']).default('management'),
        status: z.enum(['assigned', 'returned']).optional(),
        branchId: z.uuid().optional(),
        employee_id: z.uuid().optional(),
        asset_id: z.uuid().optional(),
    })
    .strict();

/**
 * Reads personal assets or authorized management assignment records.
 */
export async function listAssetAssignments(req: Request, res: Response, next: NextFunction) {
    try {
        const query = querySchema.parse(req.query);
        const access = await getAssetAccess(req);
        if (query.scope === 'mine') {
            if (query.branchId || query.employee_id || query.asset_id || req.params.id)
                throw new ValidationError('Personal asset filters are not supported');
            const data =
                query.status === 'returned'
                    ? await itAssetService.listMyReturns(req.user?.employeeId)
                    : await itAssetService.listMine(req.user?.employeeId);
            return res.json({ success: true, data });
        }
        assertAssignmentReadAccess(access, query.branchId);
        const id = req.params.id ? z.uuid().parse(req.params.id) : undefined;
        const data = await getAuthorizedAssignments(access, query, id);
        res.json({ success: true, data });
    } catch (error) {
        next(
            error instanceof z.ZodError
                ? new ValidationError('Invalid assignment query', error.flatten())
                : error
        );
    }
}

/**
 * Selects the assignment handler using the request selector.
 */
export async function createAssetAssignments(req: Request, res: Response, next: NextFunction) {
    /**
     * The two accepted selectors are mutually exclusive; their handlers validate strict schemas.
     */
    if (req.body && Object.hasOwn(req.body, 'asset_tags'))
        return assetHandoversController.assignByTags(req, res, next);
    return assetHandoversController.assignAssets(req, res, next);
}

/**
 * Resolves one open cycle and delegates its guarded return to the atomic batch handler.
 */
export async function returnAssetAssignment(req: Request, res: Response, next: NextFunction) {
    try {
        const id = z.uuid().parse(req.params.id);
        const body = returnAssignmentSchema.parse(req.body);
        const access = await requireAssetManagement(req);
        const cycle = await prisma.it_asset_assignments.findUnique({ where: { id } });
        if (!cycle) throw new NotFoundError('Assignment not found');
        const scope = await itAssetService.getScope(cycle.asset_id);
        if (
            !canAccessRecord(access, { branchId: scope.branchId }) ||
            !canAccessAssetInOrg(access.orgScope, scope)
        )
            throw new ForbiddenError();
        if (cycle.returned_at || cycle.assignment_deleted)
            throw new ConflictError('Assignment is already closed');
        return assetHandoversController.returnAssets(req, res, next, {
            employee_id: cycle.employee_id,
            date: body.date,
            remark: body.remark,
            attachments: body.attachments,
            assets: [
                { asset_id: cycle.asset_id, expected_assignment_id: cycle.id, return_note: body.return_note },
            ],
        });
    } catch (error) {
        next(
            error instanceof z.ZodError
                ? new ValidationError('Invalid return request', error.flatten())
                : error
        );
    }
}
