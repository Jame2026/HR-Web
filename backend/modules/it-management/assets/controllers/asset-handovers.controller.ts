import { validateRecordFiles } from '../services/asset-files.js';
import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessAssetInOrg, canAccessEmployeeInOrg } from '../services/asset-org-scope.js';
import { itAssetService } from '../services/it-asset.service.js';
import {
    batchAssignmentSchema,
    batchReturnSchema,
    assignmentByTagsSchema,
} from '../../validators/asset-assignment.validator.js';

type AssetAccess = Awaited<ReturnType<typeof requireAssetManagement>>;

/**
 * Checks each selected asset and collects the business-unit identifiers used by the batch operation.
 */
async function getAuthorizedAssetBranches(access: AssetAccess, items: Array<{ asset_id: string }>) {
    const branches = new Map<string, string | null>();
    for (const item of items) {
        const asset = await itAssetService.getScope(item.asset_id);
        if (
            !canAccessRecord(access, { branchId: asset.branchId }) ||
            !canAccessAssetInOrg(access.orgScope, asset)
        )
            throw new ForbiddenError();
        branches.set(item.asset_id, asset.branchId);
    }
    return branches;
}

/**
 * Maps validation and concurrent-write failures to the existing handover API errors.
 */
function handleHandoverError(error: unknown, next: NextFunction) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
        return next(new ConflictError('Asset changed. Refresh and try again'));
    next(error instanceof z.ZodError ? new ValidationError('Invalid asset request', error.flatten()) : error);
}

export class AssetHandoversController {
    /**
     * Validates the recipient and selected assets before saving all handovers atomically.
     */
    async assignAssets(req: Request, res: Response, next: NextFunction) {
        try {
            const input = batchAssignmentSchema.parse(req.body);
            const access = await requireAssetManagement(req);
            const employee = await itAssetService.getEmployeeScope(input.employee_id);
            if (
                !canAccessRecord(access, { branchId: employee.branch_id }) ||
                !canAccessEmployeeInOrg(access.orgScope, employee)
            )
                throw new ForbiddenError();
            const branches = await getAuthorizedAssetBranches(access, input.assignments);
            const checked = new Set<string>();
            for (const item of input.assignments) {
                await validateRecordFiles(req, 'assignments', item.asset_id, item.attachments, [], checked);
            }
            const actor = req.user?.email || req.user!.id;
            const data = await itAssetService.assignBatch(
                input.employee_id,
                input.assignments,
                actor,
                branches,
                access
            );
            res.json({ success: true, data });
        } catch (error) {
            handleHandoverError(error, next);
        }
    }

    /**
     * Validates return details and asset access before saving all returns atomically.
     */
    async returnAssets(req: Request, res: Response, next: NextFunction, body: unknown = req.body) {
        try {
            const input = batchReturnSchema.parse(body);
            const access = await requireAssetManagement(req);
            const branches = await getAuthorizedAssetBranches(access, input.assets);
            const owner = input.assets.length === 1 ? input.assets[0].asset_id : undefined;
            await validateRecordFiles(req, 'assignments', owner, input.attachments);
            const actor = req.user?.email || req.user!.id;
            const data = await itAssetService.returnBatch(
                input.employee_id,
                input.assets,
                { date: input.date, remark: input.remark, attachments: input.attachments },
                actor,
                branches,
                access
            );
            res.json({ success: true, data });
        } catch (error) {
            handleHandoverError(error, next);
        }
    }

    /**
     * Validates tag selection and recipient access before assigning matching inventory.
     */
    async assignByTags(req: Request, res: Response, next: NextFunction) {
        try {
            const input = assignmentByTagsSchema.safeParse(req.body);
            if (!input.success)
                return res.status(400).json({ success: false, message: 'Invalid asset assignment request' });
            const access = await requireAssetManagement(req);
            const targetEmployee = await itAssetService.getEmployeeScope(input.data.employee_id);
            const employeeBranchId = targetEmployee.branch_id;
            if (
                !canAccessRecord(access, { branchId: employeeBranchId }) ||
                !canAccessEmployeeInOrg(access.orgScope, targetEmployee)
            )
                throw new ForbiddenError();
            return res.json({
                success: true,
                data: await itAssetService.assignByTags(
                    input.data.employee_id,
                    input.data.asset_tags,
                    req.user?.email || req.user!.id,
                    access
                ),
            });
        } catch (error) {
            handleHandoverError(error, next);
        }
    }
}
export const assetHandoversController = new AssetHandoversController();
