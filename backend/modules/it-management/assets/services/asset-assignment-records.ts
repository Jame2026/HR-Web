import { Prisma, type audit_logs } from '@prisma/client';
import { ConflictError, ValidationError } from '../../../../utils/http-error.js';
import { resolveAssetRecord } from './asset-record-state.js';

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Converts a historical ISO date into the date-only value stored on a handover cycle.
 */
function assignmentDate(value: unknown): Date | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
    return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}

/**
 * Uses a valid cycle UUID or falls back to the source audit-event identity.
 */
function assignmentCycleId(value: unknown, fallback: string): string {
    return typeof value === 'string' && UUID_PATTERN.test(value) ? value : fallback;
}

/**
 * Called within the same serializable transaction as the asset and audit change.
 */
export async function syncAssetAssignment(tx: Prisma.TransactionClient, source: audit_logs) {
    if (!['Assigned', 'Returned'].includes(source.action) || !source.entity_id) return;
    const { metadata, deleted } = await resolveAssetRecord(tx, source, false);
    if (typeof metadata.employee_id !== 'string')
        throw new ValidationError('An assignment requires an employee');
    const existing = await tx.it_asset_assignments.findFirst({
        where:
            source.action === 'Assigned'
                ? { assignment_event_id: source.id }
                : { return_event_id: source.id },
    });
    const id = existing?.id || assignmentCycleId(metadata.assignment_id, source.id);
    const cycle = existing || (await tx.it_asset_assignments.findUnique({ where: { id } }));
    if (cycle && (cycle.asset_id !== source.entity_id || cycle.employee_id !== metadata.employee_id))
        throw new ConflictError('Assignment cycle belongs to a different asset or employee');
    const assigned = source.action === 'Assigned';
    if (!assigned && deleted && metadata.reverted === true) {
        const other = await tx.it_asset_assignments.findFirst({
            where: {
                asset_id: source.entity_id,
                assignment_deleted: false,
                returned_at: null,
                id: { not: id },
            },
        });
        if (other) throw new ConflictError('Cannot reopen this assignment while another assignment is open');
        await tx.it_asset_assignments.updateMany({
            where: { return_event_id: source.id },
            data: { returned_at: null, return_note: null, return_event_id: null, return_deleted: false },
        });
        return;
    }
    if (assigned && cycle?.assignment_event_id && cycle.assignment_event_id !== source.id)
        throw new ConflictError('This assignment cycle already has an assignment');
    if (!assigned && cycle?.assignment_deleted && !cycle.return_event_id)
        throw new ConflictError('This assignment was cancelled');
    if (!assigned && cycle?.return_event_id && cycle.return_event_id !== source.id)
        throw new ConflictError('This assignment was already returned');
    const assignedAt = assigned
        ? assignmentDate(metadata.effective_date ?? metadata.assigned_at ?? source.created_at.toISOString())
        : cycle?.assigned_at ?? assignmentDate(metadata.assigned_at);
    const returnedAt = assigned
        ? cycle?.returned_at
        : assignmentDate(metadata.effective_date ?? source.created_at.toISOString());
    if (assignedAt && returnedAt && returnedAt < assignedAt)
        throw new ValidationError('Return date cannot be before the assignment date');
    if (assigned && !deleted && !returnedAt) {
        const open = await tx.it_asset_assignments.findFirst({
            where: {
                asset_id: source.entity_id,
                assignment_deleted: false,
                returned_at: null,
                id: { not: id },
            },
        });
        if (open) throw new ConflictError('This asset already has an open assignment');
    }
    const fields = assigned
        ? {
              assigned_at: assignedAt,
              assign_note: typeof metadata.assign_note === 'string' ? metadata.assign_note : null,
              assignment_event_id: source.id,
              assignment_deleted: deleted,
          }
        : {
              returned_at: returnedAt,
              return_note: typeof metadata.return_note === 'string' ? metadata.return_note : null,
              return_event_id: source.id,
              return_deleted: deleted,
          };
    try {
        await tx.it_asset_assignments.upsert({
            where: { id },
            create: {
                id,
                asset_id: source.entity_id,
                employee_id: metadata.employee_id,
                ...(!assigned ? { assigned_at: assignedAt } : {}),
                ...fields,
            },
            update: fields,
        });
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            throw new ConflictError('Assignment changed. Refresh and try again');
        throw error;
    }
}
