import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import {
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ValidationError,
} from '../../../../utils/http-error.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessAssetInOrg, canAccessEmployeeInOrg } from '../services/asset-org-scope.js';

export const assetMovementPlanSchema = z
    .object({
        expected_revision: z.uuid().nullable(),
        employee_id: z.uuid(),
        date: z.iso.date(),
        remark: z.string().trim().max(2000),
    })
    .strict();

/**
 * Planning never changes custody. The next actual assignment supersedes the plan.
 *
 */
export async function assetMovementPlan(req: Request, res: Response, next: NextFunction) {
    try {
        const assetId = z.uuid().parse(req.params.id);
        const cancelling = req.method === 'DELETE';
        const input = (cancelling ? assetMovementPlanSchema.pick({ expected_revision: true }) : assetMovementPlanSchema).parse(
            req.body
        );
        const access = await requireAssetManagement(req);
        /**
         * Saves or cancels the planned recipient without changing actual custody.
         */
        const saveAssetMovementPlan = async (tx: Prisma.TransactionClient) => {
            const asset = await tx.it_assets.findFirst({
                where: { id: assetId, deleted_at: null },
                include: { employees: true },
            });
            if (!asset) throw new NotFoundError('Asset not found');
            if (
                !canAccessRecord(access, { branchId: asset.branch_id }, { allowOwn: false }) ||
                !canAccessAssetInOrg(access.orgScope, asset, asset.employees)
            )
                throw new ForbiddenError();
            const latest = await tx.audit_logs.findFirst({
                where: {
                    module: 'it',
                    entity_type: 'it_asset',
                    entity_id: assetId,
                    action: { in: ['Transfer Planned', 'Transfer Cancelled', 'Assigned'] },
                },
                orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            });
            const active = latest?.action === 'Transfer Planned' ? latest : null;
            if ((active?.id ?? null) !== input.expected_revision)
                throw new ConflictError('Next recipient changed. Refresh and try again');
            if (cancelling && !active) throw new ConflictError('There is no pending transfer');
            const plan = !cancelling ? assetMovementPlanSchema.parse(input) : null;
            const employee = plan
                ? await tx.employees.findFirst({ where: { id: plan.employee_id, deleted_at: null } })
                : null;
            if (plan) {
                const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh' }).format(
                    new Date()
                );
                if (plan.date < today)
                    throw new ValidationError('Planned assignment date cannot be in the past');
                if (!employee) throw new NotFoundError('Employee not found');
                if (
                    !canAccessRecord(access, { branchId: employee.branch_id }) ||
                    !canAccessEmployeeInOrg(access.orgScope, employee)
                )
                    throw new ForbiddenError();
                if (employee.status !== 'active')
                    throw new ValidationError('Only active employees can receive assets');
                if (!['inventory', 'active'].includes(asset.status || ''))
                    throw new ValidationError('Only available or assigned assets can have a next recipient');
                if (employee.id === asset.employee_id)
                    throw new ValidationError('Select a different next recipient');
            }
            return tx.audit_logs.create({
                data: {
                    module: 'it',
                    entity_type: 'it_asset',
                    entity_id: assetId,
                    branch_id: asset.branch_id,
                    action: cancelling ? 'Transfer Cancelled' : 'Transfer Planned',
                    actor_name: req.user?.email || req.user!.id,
                    description: cancelling ? 'Next recipient cancelled' : 'Next recipient planned',
                    metadata: {
                        asset_name: asset.name,
                        asset_tag: asset.asset_tag,
                        employee_id: employee?.id ?? null,
                        employee_name: employee
                            ? employee.display_name?.trim() || `${employee.last_name} ${employee.first_name}`
                            : null,
                        employee_code: employee?.employee_code ?? null,
                        department: employee?.department ?? null,
                        division: employee?.division ?? null,
                        site: employee?.site ?? null,
                        effective_date: plan?.date ?? null,
                        remark: plan?.remark ?? null,
                        previous_plan: active?.id ?? null,
                    },
                },
            });
        };

        const data = await prisma.$transaction(saveAssetMovementPlan, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
        res.json({ success: true, data });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
            return next(new ConflictError('Asset changed. Refresh and try again'));
        next(
            error instanceof z.ZodError
                ? new ValidationError('Invalid movement plan', error.flatten())
                : error
        );
    }
}
