import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessAssetInOrg } from '../services/asset-org-scope.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { effectiveRecordDate, resolveAssetRecord } from '../services/asset-record-state.js';

/** Corrections and soft deletion are appended; original lifecycle evidence remains intact. */
export async function changeAssetRecord(req: Request, res: Response, next: NextFunction) {
    try {
        const id = z.uuid().parse(req.params.recordId);
        const removing = req.method === 'DELETE';
        const input = z
            .object({
                expected_revision: z.uuid(),
                date: z.iso.date().optional(),
                remark: z.string().trim().max(2000).optional(),
            })
            .strict()
            .refine((value) =>
                removing
                    ? value.date === undefined && value.remark === undefined
                    : value.date !== undefined && value.remark !== undefined,
            )
            .safeParse(req.body);
        if (!input.success) throw new ValidationError('Invalid asset record request', input.error.flatten());
        const access = await requireAssetManagement(req);
        const data = await prisma.$transaction(
            async (tx) => {
                const source = await tx.audit_logs.findFirst({
                    where: { id, module: 'it', entity_type: 'it_asset', action: { in: ['Assigned', 'Returned'] } },
                });
                if (!source) throw new NotFoundError('Assignment or return record not found');
                const meta = source.metadata as Record<string, unknown> | null;
                let branchId = source.branch_id;
                if (!branchId && typeof meta?.employee_id === 'string') {
                    const employee = await tx.employees.findFirst({
                        where: { id: meta.employee_id },
                        select: { branch_id: true },
                    });
                    branchId = employee?.branch_id ?? null;
                }
                if ((!branchId && !access.global) || !canAccessRecord(access, { branchId }, { allowOwn: false }))
                    throw new ForbiddenError();
                if (access.scopedByOrg) {
                    const scopedAsset = source.entity_id
                        ? await tx.it_assets.findFirst({
                              where: { id: source.entity_id, deleted_at: null },
                              select: {
                                  employee_id: true,
                                  employees: {
                                      select: {
                                          id: true,
                                          department: true,
                                          division: true,
                                          reports_to: true,
                                          head_of_department_id: true,
                                      },
                                  },
                              },
                          })
                        : null;
                    if (!scopedAsset || !canAccessAssetInOrg(access.orgScope, scopedAsset, scopedAsset.employees))
                        throw new ForbiddenError();
                }
                const current = await resolveAssetRecord(tx, source);
                const revision = current.revision;
                if (current.deleted || revision !== input.data.expected_revision)
                    throw new ConflictError('Record changed. Refresh and try again');
                if (removing && source.action === 'Assigned') {
                    const lifecycle = await tx.audit_logs.findMany({
                        where: {
                            module: 'it',
                            entity_type: 'it_asset',
                            entity_id: source.entity_id,
                            action: 'Returned',
                        },
                    });
                    const completed =
                        typeof meta?.assignment_id === 'string' &&
                        lifecycle.some(
                            (event) =>
                                (event.metadata as Record<string, unknown> | null)?.assignment_id ===
                                meta.assignment_id,
                        );
                    if (!completed)
                        throw new ConflictError('Return the asset before deleting an active assignment record');
                }
                if (input.data.date !== undefined) {
                    if (
                        source.action === 'Assigned' &&
                        current.metadata.to_date_never === false &&
                        typeof current.metadata.to_date === 'string' &&
                        input.data.date > current.metadata.to_date
                    ) {
                        throw new ValidationError('Assignment date cannot be after the end date');
                    }
                    const events = await tx.audit_logs.findMany({
                        where: {
                            module: 'it',
                            entity_type: 'it_asset',
                            entity_id: source.entity_id,
                            action: source.action === 'Assigned' ? 'Returned' : 'Assigned',
                        },
                    });
                    const counterpart =
                        typeof meta?.assignment_id === 'string'
                            ? events.find(
                                  (event) =>
                                      (event.metadata as Record<string, unknown> | null)?.assignment_id ===
                                      meta.assignment_id,
                              )
                            : undefined;
                    const counterpartDate = counterpart
                        ? effectiveRecordDate(counterpart, (await resolveAssetRecord(tx, counterpart)).metadata)
                        : source.action === 'Returned' && typeof meta?.assigned_at === 'string'
                          ? meta.assigned_at.slice(0, 10)
                          : null;
                    if (counterpartDate) {
                        if (source.action === 'Returned' && input.data.date < counterpartDate)
                            throw new ValidationError('Return date cannot be before the assignment date');
                        if (source.action === 'Assigned' && input.data.date > counterpartDate)
                            throw new ValidationError('Assignment date cannot be after the return date');
                    }
                }
                const correction =
                    input.data.date !== undefined
                        ? { effective_date: input.data.date, remark: input.data.remark ?? '' }
                        : {};
                return tx.audit_logs.create({
                    data: {
                        module: 'it',
                        entity_type: 'it_asset_record',
                        entity_id: id,
                        branch_id: branchId,
                        action: removing ? 'Record Deleted' : 'Record Updated',
                        actor_name: req.user?.email || req.user!.id,
                        description: `${source.action} record ${removing ? 'deleted' : 'updated'}: ${meta?.asset_name || source.entity_id}`,
                        metadata: {
                            record_id: id,
                            previous_revision: revision,
                            record_action: source.action,
                            asset_name: meta?.asset_name ?? null,
                            asset_tag: meta?.asset_tag ?? null,
                            ...correction,
                        } as Prisma.InputJsonObject,
                    },
                });
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        res.json({ success: true, data });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
            return next(new ConflictError('Record changed. Refresh and try again'));
        next(error);
    }
}
