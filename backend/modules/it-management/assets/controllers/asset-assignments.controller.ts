import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { ForbiddenError, NotFoundError, ValidationError, ConflictError } from '../../../../utils/http-error.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { getAssetAccess, requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessAssetInOrg } from '../services/asset-org-scope.js';
import { resolveAssetRecord } from '../services/asset-record-state.js';
import { itAssetService } from '../services/it-asset.service.js';
import { itAssetController } from './it-asset.controller.js';
import { assetAttachmentsSchema } from '../../validators/it-asset.validator.js';

const querySchema = z.object({
    scope: z.enum(['management', 'mine']).default('management'),
    status: z.enum(['assigned', 'returned']).optional(),
    branchId: z.uuid().optional(),
    employee_id: z.uuid().optional(),
    asset_id: z.uuid().optional(),
}).strict();

/** Management returns assignment resources; scope=mine preserves the personal asset view. */
export async function listAssetAssignments(req: Request, res: Response, next: NextFunction) {
    try {
        const query = querySchema.parse(req.query);
        const access = await getAssetAccess(req);
        if (query.scope === 'mine') {
            if (query.branchId || query.employee_id || query.asset_id || req.params.id)
                throw new ValidationError('Personal asset filters are not supported');
            const data = query.status === 'returned'
                ? await itAssetService.listMyReturns(req.user?.employeeId)
                : await itAssetService.listMine(req.user?.employeeId);
            return res.json({ success: true, data });
        }
        if (access.employeeOnly || !access.hasModule) throw new ForbiddenError();
        if (query.branchId && !canAccessRecord(access, { branchId: query.branchId }, { allowOwn: false }))
            throw new ForbiddenError();
        const id = req.params.id ? z.uuid().parse(req.params.id) : undefined;
        const branchId = query.branchId ?? (!access.global ? access.branchId : undefined);
        if (!access.global && !branchId) throw new ForbiddenError();
        const cycles = await prisma.it_asset_assignments.findMany({
            where: {
                ...(id ? { id } : {}),
                ...(query.employee_id ? { employee_id: query.employee_id } : {}),
                ...(query.asset_id ? { asset_id: query.asset_id } : {}),
                ...(query.status === 'assigned' ? { returned_at: null, assignment_deleted: false }
                    : query.status === 'returned' ? { returned_at: { not: null }, return_deleted: false } : {}),
                ...(branchId ? { OR: [{ assignment_event: { branch_id: branchId } }, { return_event: { branch_id: branchId } }] } : {}),
            },
            include: {
                assignment_event: true, return_event: true,
                asset: { select: { employee_id: true, employees: { select: { id: true, department: true, division: true, reports_to: true, head_of_department_id: true } } } },
            },
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        });
        const data = [];
        for (const cycle of cycles) {
            const visible = (event: typeof cycle.assignment_event) => !!event &&
                canAccessRecord(access, { branchId: event.branch_id }, { allowOwn: false }) &&
                canAccessAssetInOrg(access.orgScope, cycle.asset, cycle.asset.employees);
            const assignment = visible(cycle.assignment_event) && !cycle.assignment_deleted
                ? await resolveAssetRecord(prisma, cycle.assignment_event!) : null;
            const returned = visible(cycle.return_event) && !cycle.return_deleted
                ? await resolveAssetRecord(prisma, cycle.return_event!) : null;
            if (!assignment && !returned) continue;
            data.push({ id: cycle.id, asset_id: cycle.asset_id, employee_id: cycle.employee_id,
                assigned_at: cycle.assigned_at, returned_at: cycle.returned_at,
                assignment: assignment && !assignment.deleted ? assignment : null,
                return: returned && !returned.deleted ? returned : null,
            });
        }
        if (id && !data.length) throw new NotFoundError('Assignment not found');
        res.json({ success: true, data: id ? data[0] : data });
    } catch (error) {
        next(error instanceof z.ZodError ? new ValidationError('Invalid assignment query', error.flatten()) : error);
    }
}

export async function createAssetAssignments(req: Request, res: Response, next: NextFunction) {
    // The two accepted selectors are mutually exclusive; their handlers validate strict schemas.
    if (req.body && Object.hasOwn(req.body, 'asset_tags')) return itAssetController.assignByTags(req, res, next);
    return itAssetController.batch(req, res, next);
}

export async function returnAssetAssignment(req: Request, res: Response, next: NextFunction) {
    try {
        const id = z.uuid().parse(req.params.id);
        const body = z.object({ date: z.iso.date(), remark: z.string().trim().min(1).max(2000),
            return_note: z.string().trim().max(2000).optional(), attachments: assetAttachmentsSchema.optional(),
        }).strict().parse(req.body);
        const access = await requireAssetManagement(req);
        const cycle = await prisma.it_asset_assignments.findUnique({ where: { id } });
        if (!cycle) throw new NotFoundError('Assignment not found');
        const scope = await itAssetService.getScope(cycle.asset_id);
        if (!canAccessRecord(access, { branchId: scope.branchId }) || !canAccessAssetInOrg(access.orgScope, scope))
            throw new ForbiddenError();
        if (cycle.returned_at || cycle.assignment_deleted) throw new ConflictError('Assignment is already closed');
        return itAssetController.batch(req, res, next, true, {
            employee_id: cycle.employee_id, date: body.date, remark: body.remark, attachments: body.attachments,
            assets: [{ asset_id: cycle.asset_id, expected_assignment_id: cycle.id, return_note: body.return_note }],
        });
    } catch (error) {
        next(error instanceof z.ZodError ? new ValidationError('Invalid return request', error.flatten()) : error);
    }
}
