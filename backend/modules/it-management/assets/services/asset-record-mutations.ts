import { Prisma, type audit_logs } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import {
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ValidationError,
} from '../../../../utils/http-error.js';
import type {
    AssetRecordPart,
    DeleteAssetRecordInput,
    UpdateAssetRecordInput,
} from '../controllers/it-asset-record.controller.js';
import { syncAssetAssignment } from './asset-assignment-records.js';
import { canAccessAssetInOrg } from './asset-org-scope.js';
import { effectiveRecordDate, resolveAssetRecord } from './asset-record-state.js';
import { assertAssetRecipient, assertInventoryAccess, type requireAssetManagement } from './it-asset-access.js';
import { itAssetService, type AssetRecordInfo } from './it-asset.service.js';

type Transaction = Prisma.TransactionClient;
type AssetAccess = Awaited<ReturnType<typeof requireAssetManagement>>;
interface RecordChangeContext {
    assignmentId: string;
    part: AssetRecordPart;
    access: AssetAccess;
    actor: string;
    validateFiles: (assetId: string, files: UpdateAssetRecordInput['attachments'], previous: unknown) => Promise<void>;
}
interface AuthorizedRecord {
    sourceEvent: audit_logs;
    sourceMetadata: Record<string, unknown>;
    resolvedRecord: Awaited<ReturnType<typeof resolveAssetRecord>>;
    branchId: string | null;
}
type NormalizedUpdate = UpdateAssetRecordInput & { date: string; remark: string };

/**
 * Loads the selected handover event, verifies access, and rejects stale or deleted revisions.
 */
async function loadAuthorizedRecord(
    tx: Transaction,
    context: RecordChangeContext,
    expectedRevision: string
): Promise<AuthorizedRecord> {
    const assignment = await tx.it_asset_assignments.findUnique({ where: { id: context.assignmentId } });
    const eventId = context.part === 'return' ? assignment?.return_event_id : assignment?.assignment_event_id;
    if (!eventId) throw new NotFoundError('Assignment or return record not found');
    const sourceEvent = await tx.audit_logs.findFirst({
        where: {
            id: eventId,
            module: 'it',
            entity_type: 'it_asset',
            action: context.part === 'return' ? 'Returned' : 'Assigned',
        },
    });
    if (!sourceEvent) throw new NotFoundError('Assignment or return record not found');
    const sourceMetadata = (sourceEvent.metadata as Record<string, unknown> | null) ?? {};
    let branchId = sourceEvent.branch_id;
    if (!branchId && typeof sourceMetadata.employee_id === 'string') {
        const employee = await tx.employees.findFirst({
            where: { id: sourceMetadata.employee_id },
            select: { branch_id: true },
        });
        branchId = employee?.branch_id ?? null;
    }
    if (
        (!branchId && !context.access.global) ||
        !canAccessRecord(context.access, { branchId }, { allowOwn: false })
    )
        throw new ForbiddenError();
    await validateRecordOrganization(tx, context.access, sourceEvent);
    const resolvedRecord = await resolveAssetRecord(tx, sourceEvent);
    if (resolvedRecord.deleted || resolvedRecord.revision !== expectedRevision)
        throw new ConflictError('Record changed. Refresh and try again');
    return { sourceEvent, sourceMetadata, resolvedRecord, branchId };
}

/**
 * Checks that an organization-scoped manager can access the asset tied to the event.
 */
async function validateRecordOrganization(tx: Transaction, access: AssetAccess, sourceEvent: audit_logs) {
    if (access.global) return;
    const asset = sourceEvent.entity_id
        ? await tx.it_assets.findFirst({
              where: { id: sourceEvent.entity_id, deleted_at: null },
              select: {
                  employee_id: true,
                  branch_id: true,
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
    if (!asset) throw new ForbiddenError();
    assertInventoryAccess(access, asset);
    const employeeId = (sourceEvent.metadata as Record<string, unknown> | null)?.employee_id;
    if (typeof employeeId === 'string') {
        const employee = await tx.employees.findFirst({
            where: { id: employeeId },
            select: { id: true, branch_id: true, department: true, division: true, reports_to: true, head_of_department_id: true },
        });
        if (!employee) throw new ForbiddenError();
        assertAssetRecipient(access, employee);
    }
}

/**
 * Identifies updates that change the assignment duration or due date.
 */
function hasAssignmentFields(input: UpdateAssetRecordInput) {
    return input.assign_for !== undefined || input.to_date_never !== undefined || input.to_date !== undefined;
}

/**
 * Merges omitted values from the current record without mutating the request input.
 * Validates action-specific fields and normalizes the assignment end date.
 */
function normalizeUpdate(input: UpdateAssetRecordInput, record: AuthorizedRecord): NormalizedUpdate {
    const {
        sourceEvent,
        resolvedRecord: { metadata },
    } = record;
    const normalized = {
        ...input,
        date: input.date ?? effectiveRecordDate(sourceEvent, metadata),
        remark: input.remark ?? (typeof metadata.remark === 'string' ? metadata.remark : ''),
    };
    if (hasAssignmentFields(input)) {
        if (sourceEvent.action !== 'Assigned')
            throw new ValidationError('Assign For and To Date apply to assignment records only');
        const never = input.to_date_never ?? metadata.to_date_never ?? true;
        const end = input.to_date !== undefined ? input.to_date : metadata.to_date;
        if ((never && input.to_date) || (!never && (typeof end !== 'string' || end < normalized.date)))
            throw new ValidationError('End date must be on or after the assignment date, or choose Never');
        normalized.to_date_never = Boolean(never);
        normalized.to_date = never ? null : (end as string);
    }
    if (input.return_note !== undefined && sourceEvent.action !== 'Returned')
        throw new ValidationError('Verification notes apply to return records only');
    if (input.assign_note !== undefined && sourceEvent.action !== 'Assigned')
        throw new ValidationError('Assignment verification notes apply to assignment records only');
    return normalized;
}

/**
 * Checks the assignment end date and the order of assignment and return dates.
 * Uses the audit assigned date when a historical return has no linked cycle date.
 */
async function validateRecordDates(tx: Transaction, record: AuthorizedRecord, input: NormalizedUpdate) {
    const {
        sourceEvent,
        resolvedRecord: { metadata },
    } = record;
    const never = input.to_date_never ?? metadata.to_date_never;
    const end = input.to_date !== undefined ? input.to_date : metadata.to_date;
    if (sourceEvent.action === 'Assigned' && never === false && typeof end === 'string' && input.date > end)
        throw new ValidationError('Assignment date cannot be after the end date');
    const cycle = await tx.it_asset_assignments.findFirst({
        where:
            sourceEvent.action === 'Assigned'
                ? { assignment_event_id: sourceEvent.id }
                : { return_event_id: sourceEvent.id },
        select: { assigned_at: true, returned_at: true },
    });
    const counterpartDate =
        (sourceEvent.action === 'Assigned' ? cycle?.returned_at : cycle?.assigned_at)
            ?.toISOString()
            .slice(0, 10) ??
        (sourceEvent.action === 'Returned' && typeof metadata.assigned_at === 'string'
            ? metadata.assigned_at.slice(0, 10)
            : null);
    if (!counterpartDate) return;
    if (sourceEvent.action === 'Returned' && input.date < counterpartDate)
        throw new ValidationError('Return date cannot be before the assignment date');
    if (sourceEvent.action === 'Assigned' && input.date > counterpartDate)
        throw new ValidationError('Assignment date cannot be after the return date');
}

/**
 * Determines whether the update selects a different employee or asset.
 */
function changesHandoverIdentity(record: AuthorizedRecord, input: UpdateAssetRecordInput) {
    return (
        (input.employee_id !== undefined && input.employee_id !== record.sourceMetadata.employee_id) ||
        (input.asset_id !== undefined && input.asset_id !== record.sourceEvent.entity_id)
    );
}

/**
 * Replaces the handover within the current transaction while preserving omitted fields.
 */
async function replaceHandover(
    tx: Transaction,
    record: AuthorizedRecord,
    input: NormalizedUpdate,
    actor: string,
    access: AssetAccess
) {
    const { sourceEvent, sourceMetadata, resolvedRecord } = record;
    const assetId = input.asset_id ?? sourceEvent.entity_id!;
    const employeeId = input.employee_id ?? (sourceMetadata.employee_id as string);
    const target = await tx.it_assets.findFirst({
        where: { id: assetId, deleted_at: null },
        include: { employees: true },
    });
    if (!target) throw new NotFoundError('Asset not found');
    assertInventoryAccess(access, target);
    const employee = await tx.employees.findFirst({ where: { id: employeeId, deleted_at: null } });
    if (!employee) throw new NotFoundError('Employee not found');
    assertAssetRecipient(access, employee);
    const branchId = target.branch_id;
    const previous = resolvedRecord.metadata as AssetRecordInfo;
    await itAssetService.reviseRecordInTransaction(
        tx,
        sourceEvent,
        resolvedRecord.revision,
        {
            employee_id: employeeId,
            asset_id: assetId,
            date: input.date,
            remark: input.remark,
            return_note: input.return_note ?? previous.return_note,
            assign_note: input.assign_note ?? previous.assign_note,
            attachments: input.attachments ?? previous.attachments,
            assign_for: input.assign_for ?? previous.assign_for ?? 'Full Day',
            to_date_never: input.to_date_never ?? previous.to_date_never ?? true,
            to_date: input.to_date !== undefined ? input.to_date : previous.to_date ?? null,
        },
        actor,
        branchId
    );
    return { replaced: true };
}

/**
 * Builds audit correction fields while preserving explicit empty notes and attachment lists.
 */
function buildCorrection(input: NormalizedUpdate, metadata: Record<string, unknown>) {
    const correction: Record<string, unknown> = { effective_date: input.date, remark: input.remark };
    for (const field of ['return_note', 'assign_note', 'attachments'] as const) {
        if (input[field] !== undefined) correction[field] = input[field];
    }
    if (hasAssignmentFields(input)) {
        correction.assign_for = input.assign_for ?? metadata.assign_for ?? null;
        correction.to_date_never = input.to_date_never ?? metadata.to_date_never ?? null;
        correction.to_date = input.to_date !== undefined ? input.to_date : metadata.to_date ?? null;
    }
    return correction;
}

/**
 * Appends correction or deletion evidence and synchronizes the assignment in the same transaction.
 */
async function appendRecordChange(
    tx: Transaction,
    record: AuthorizedRecord,
    actor: string,
    action: 'Record Updated' | 'Record Deleted',
    correction: Record<string, unknown> = {}
) {
    const { sourceEvent, sourceMetadata, resolvedRecord, branchId } = record;
    const verb = action === 'Record Deleted' ? 'deleted' : 'updated';
    const event = await tx.audit_logs.create({
        data: {
            module: 'it',
            entity_type: 'it_asset_record',
            entity_id: sourceEvent.id,
            branch_id: branchId,
            action,
            actor_name: actor,
            description: `${sourceEvent.action} record ${verb}: ${
                sourceMetadata.asset_name || sourceEvent.entity_id
            }`,
            metadata: {
                record_id: sourceEvent.id,
                previous_revision: resolvedRecord.revision,
                record_action: sourceEvent.action,
                asset_name: sourceMetadata.asset_name ?? null,
                asset_tag: sourceMetadata.asset_tag ?? null,
                ...correction,
            } as Prisma.InputJsonObject,
        },
    });
    await syncAssetAssignment(tx, sourceEvent);
    return event;
}

/**
 * Checks access to the current asset before applying the guarded force-deletion rules.
 */
async function forceDeleteRecord(tx: Transaction, context: RecordChangeContext, record: AuthorizedRecord) {
    const { sourceEvent, resolvedRecord } = record;
    const asset = sourceEvent.entity_id
        ? await tx.it_assets.findFirst({
              where: { id: sourceEvent.entity_id, deleted_at: null },
              include: { employees: true },
          })
        : null;
    if (!asset) throw new NotFoundError('Asset not found');
    if (
        !canAccessRecord(context.access, { branchId: asset.branch_id }, { allowOwn: false }) ||
        !canAccessAssetInOrg(context.access.orgScope, asset, asset.employees)
    )
        throw new ForbiddenError();
    return itAssetService.forceDeleteAssignmentInTransaction(
        tx,
        sourceEvent,
        resolvedRecord.revision,
        context.actor
    );
}

/**
 * Updates or replaces a handover in one serializable transaction.
 * Preserves access checks, revision protection, and assignment synchronization.
 */
export async function updateAssetRecord(context: RecordChangeContext, input: UpdateAssetRecordInput) {
    /**
     * Checks the current revision and applies the handover correction or replacement atomically.
     */
    const updateRecordInTransaction = async (tx: Prisma.TransactionClient) => {
        const record = await loadAuthorizedRecord(tx, context, input.expected_revision);
        const update = normalizeUpdate(input, record);
        await context.validateFiles(
            update.asset_id ?? record.sourceEvent.entity_id!,
            input.attachments,
            record.resolvedRecord.metadata.attachments
        );
        if (changesHandoverIdentity(record, update))
            return replaceHandover(tx, record, update, context.actor, context.access);
        await validateRecordDates(tx, record, update);
        const correction = buildCorrection(update, record.resolvedRecord.metadata);
        return appendRecordChange(tx, record, context.actor, 'Record Updated', correction);
    };

    return prisma.$transaction(updateRecordInTransaction, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
}

/**
 * Removes a record from display while retaining audit evidence.
 * Requires a completed assignment for ordinary deletion or applies guarded force deletion.
 */
export async function deleteAssetRecord(context: RecordChangeContext, input: DeleteAssetRecordInput) {
    /**
     * Checks deletion rules and records the deletion evidence in the same transaction.
     */
    const deleteRecordInTransaction = async (tx: Prisma.TransactionClient) => {
        const record = await loadAuthorizedRecord(tx, context, input.expected_revision);
        if (input.force) return forceDeleteRecord(tx, context, record);
        if (record.sourceEvent.action === 'Assigned') {
            const completed = await tx.it_asset_assignments.findFirst({
                where: { assignment_event_id: record.sourceEvent.id, returned_at: { not: null } },
                select: { id: true },
            });
            if (!completed)
                throw new ConflictError('Return the asset before deleting an active assignment record');
        }
        return appendRecordChange(tx, record, context.actor, 'Record Deleted');
    };

    return prisma.$transaction(deleteRecordInTransaction, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
}
