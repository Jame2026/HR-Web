import { syncAssetAssignment } from '../services/asset-assignment-records.js';
import type { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../config/database.js';
import { requireAssetManagement } from '../services/it-asset-access.js';
import { canAccessAssetInOrg, canAccessEmployeeInOrg } from '../services/asset-org-scope.js';
import { itAssetService } from '../services/it-asset.service.js';
import { assignmentFields, verificationNotesSchema } from '../../validators/asset-assignment.validator.js';
import { assetAttachmentsSchema } from '../../validators/it-asset.validator.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../../utils/http-error.js';
import { effectiveRecordDate, resolveAssetRecord } from '../services/asset-record-state.js';

/** Corrections and soft deletion are appended; original lifecycle evidence remains intact. */
export async function changeAssetRecord(req: Request, res: Response, next: NextFunction) {
    try {
        const assignmentId = z.uuid().parse(req.params.id);
        const { part } = z.object({ part: z.enum(['assignment', 'return']).default('assignment') }).strict().parse(req.query);
        const removing = req.method === 'DELETE';
        const input = z
            .object({
                expected_revision: z.uuid(),
                force: z.boolean().optional(),
                date: z.iso.date().optional(),
                remark: z.string().trim().max(2000).optional(),
                return_note: verificationNotesSchema.optional(),
                assign_note: verificationNotesSchema.optional(),
                attachments: assetAttachmentsSchema.optional(),
                // Optional: changing these replaces the record (undo + redo) instead of correcting it.
                employee_id: z.uuid().optional(),
                asset_id: z.uuid().optional(),
                assign_for: assignmentFields.assign_for.optional(),
                to_date_never: z.boolean().optional(),
                to_date: z.iso.date().nullable().optional(),
            })
            .strict()
            .refine((value) =>
                removing
                    ? Object.keys(value).every((key) => ['expected_revision', 'force'].includes(key))
                    : value.force === undefined && Object.keys(value).some(key => key !== 'expected_revision'),
            )
            .safeParse(req.body);
        if (!input.success) throw new ValidationError('Invalid asset record request', input.error.flatten());
        const access = await requireAssetManagement(req);
        // Scope checks for a new employee/asset run up front, mirroring the create endpoints.
        let targetBranchId: string | null | undefined;
        if (input.data.asset_id) {
            const scope = await itAssetService.getScope(input.data.asset_id);
            if (!canAccessRecord(access, { branchId: scope.branchId }) || !canAccessAssetInOrg(access.orgScope, scope))
                throw new ForbiddenError();
            targetBranchId = scope.branchId;
        }
        if (input.data.employee_id) {
            const employee = await itAssetService.getEmployeeScope(input.data.employee_id);
            if (!canAccessRecord(access, { branchId: employee.branch_id }) || !canAccessEmployeeInOrg(access.orgScope, employee))
                throw new ForbiddenError();
        }
        const data = await prisma.$transaction(
            async (tx) => {
                const assignment = await tx.it_asset_assignments.findUnique({ where: { id: assignmentId } });
                const id = part === 'return' ? assignment?.return_event_id : assignment?.assignment_event_id;
                if (!id) throw new NotFoundError('Assignment or return record not found');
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
                if (!removing) {
                    input.data.date ??= effectiveRecordDate(source, current.metadata);
                    input.data.remark ??= typeof current.metadata.remark === 'string' ? current.metadata.remark : '';
                }
                if (removing && input.data.force) {
                    const asset = source.entity_id ? await tx.it_assets.findFirst({
                        where: { id: source.entity_id, deleted_at: null }, include: { employees: true },
                    }) : null;
                    if (!asset) throw new NotFoundError('Asset not found');
                    if (!canAccessRecord(access, { branchId: asset.branch_id }, { allowOwn: false }) ||
                        !canAccessAssetInOrg(access.orgScope, asset, asset.employees)) throw new ForbiddenError();
                    return itAssetService.forceDeleteAssignmentInTransaction(
                        tx, source, revision, req.user?.email || req.user!.id,
                    );
                }
                const assignFields =
                    input.data.assign_for !== undefined ||
                    input.data.to_date_never !== undefined ||
                    input.data.to_date !== undefined;
                if (assignFields && source.action !== 'Assigned')
                    throw new ValidationError('Assign For and To Date apply to assignment records only');
                if (assignFields) {
                    const never = input.data.to_date_never ?? current.metadata.to_date_never ?? true;
                    const end = input.data.to_date !== undefined ? input.data.to_date : current.metadata.to_date;
                    if ((never && input.data.to_date) || (!never && (typeof end !== 'string' || end < input.data.date!)))
                        throw new ValidationError('End date must be on or after the assignment date, or choose Never');
                    input.data.to_date_never = Boolean(never);
                    input.data.to_date = never ? null : end as string;
                }
                if (input.data.return_note !== undefined && source.action !== 'Returned')
                    throw new ValidationError('Verification notes apply to return records only');
                if (input.data.assign_note !== undefined && source.action !== 'Assigned')
                    throw new ValidationError('Assignment verification notes apply to assignment records only');
                const replacing =
                    !removing &&
                    ((input.data.employee_id !== undefined && input.data.employee_id !== meta?.employee_id) ||
                        (input.data.asset_id !== undefined && input.data.asset_id !== source.entity_id));
                if (replacing) {
                    const assetId = input.data.asset_id ?? source.entity_id!;
                    if (targetBranchId === undefined) targetBranchId = (await itAssetService.getScope(assetId)).branchId;
                    const pick = <T,>(value: T | undefined, key: string) =>
                        value !== undefined ? value : (current.metadata[key] as T | undefined);
                    await itAssetService.reviseRecordInTransaction(
                        tx,
                        source,
                        revision,
                        {
                            employee_id: input.data.employee_id ?? (meta?.employee_id as string),
                            asset_id: assetId,
                            date: input.data.date!,
                            remark: input.data.remark!,
                            return_note: pick(input.data.return_note, 'return_note'),
                            assign_note: pick(input.data.assign_note, 'assign_note'),
                            attachments: pick(input.data.attachments, 'attachments'),
                            assign_for: pick(input.data.assign_for, 'assign_for') ?? 'Full Day',
                            to_date_never: pick(input.data.to_date_never, 'to_date_never') ?? true,
                            to_date: pick(input.data.to_date, 'to_date') ?? null,
                        },
                        req.user?.email || req.user!.id,
                        targetBranchId,
                    );
                    return { replaced: true };
                }
                if (removing && source.action === 'Assigned') {
                    const completed = await tx.it_asset_assignments.findFirst({
                        where: { assignment_event_id: source.id, returned_at: { not: null } },
                        select: { id: true },
                    });
                    if (!completed)
                        throw new ConflictError('Return the asset before deleting an active assignment record');
                }
                if (input.data.date !== undefined) {
                    const toDateNever = input.data.to_date_never ?? current.metadata.to_date_never;
                    const toDate = input.data.to_date !== undefined ? input.data.to_date : current.metadata.to_date;
                    if (
                        source.action === 'Assigned' &&
                        toDateNever === false &&
                        typeof toDate === 'string' &&
                        input.data.date > toDate
                    ) {
                        throw new ValidationError('Assignment date cannot be after the end date');
                    }
                    const cycle = await tx.it_asset_assignments.findFirst({
                        where: source.action === 'Assigned' ? { assignment_event_id: source.id } : { return_event_id: source.id },
                        select: { assigned_at: true, returned_at: true },
                    });
                    const counterpartDate = (source.action === 'Assigned' ? cycle?.returned_at : cycle?.assigned_at)?.toISOString().slice(0, 10)
                        ?? (source.action === 'Returned' && typeof current.metadata.assigned_at === 'string'
                            ? current.metadata.assigned_at.slice(0, 10) : null);
                    if (counterpartDate) {
                        if (source.action === 'Returned' && input.data.date < counterpartDate)
                            throw new ValidationError('Return date cannot be before the assignment date');
                        if (source.action === 'Assigned' && input.data.date > counterpartDate)
                            throw new ValidationError('Assignment date cannot be after the return date');
                    }
                }
                const correction =
                    input.data.date !== undefined
                        ? {
                              effective_date: input.data.date,
                              remark: input.data.remark ?? '',
                              ...(input.data.return_note !== undefined
                                  ? { return_note: input.data.return_note }
                                  : {}),
                              ...(input.data.assign_note !== undefined
                                  ? { assign_note: input.data.assign_note }
                                  : {}),
                              ...(input.data.attachments !== undefined
                                  ? { attachments: input.data.attachments }
                                  : {}),
                              ...(assignFields
                                  ? {
                                        assign_for: input.data.assign_for ?? current.metadata.assign_for ?? null,
                                        to_date_never: input.data.to_date_never ?? current.metadata.to_date_never ?? null,
                                        to_date:
                                            input.data.to_date !== undefined
                                                ? input.data.to_date
                                                : (current.metadata.to_date ?? null),
                                    }
                                  : {}),
                          }
                        : {};
                const event = await tx.audit_logs.create({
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
                await syncAssetAssignment(tx, source);
                return event;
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
