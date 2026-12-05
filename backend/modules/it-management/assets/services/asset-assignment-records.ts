import type { audit_logs, Prisma } from '@prisma/client';
import { resolveAssetRecord } from './asset-record-state.js';

/** Called within the same serializable transaction as the asset and audit change. */
export async function syncAssetAssignment(tx: Prisma.TransactionClient, source: audit_logs) {
    if (!['Assigned', 'Returned'].includes(source.action) || !source.entity_id) return;
    const { metadata, deleted } = await resolveAssetRecord(tx, source, false);
    if (typeof metadata.employee_id !== 'string') return;
    const existing = await tx.it_asset_assignments.findFirst({
        where: source.action === 'Assigned' ? { assignment_event_id: source.id } : { return_event_id: source.id },
        select: { id: true },
    });
    const id = existing?.id || (typeof metadata.assignment_id === 'string' &&
        /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(metadata.assignment_id) ? metadata.assignment_id : source.id);
    const day = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)
        ? new Date(`${value.slice(0, 10)}T00:00:00.000Z`) : null;
    const assigned = source.action === 'Assigned';
    if (!assigned && deleted && metadata.reverted === true) {
        await tx.it_asset_assignments.updateMany({
            where: { return_event_id: source.id },
            data: { returned_at: null, return_note: null, return_event_id: null, return_deleted: false },
        });
        return;
    }
    const fields = assigned ? {
        assigned_at: day(metadata.effective_date ?? metadata.assigned_at ?? source.created_at.toISOString()),
        assign_note: typeof metadata.assign_note === 'string' ? metadata.assign_note : null,
        assignment_event_id: source.id,
        assignment_deleted: deleted,
    } : {
        returned_at: day(metadata.effective_date ?? source.created_at.toISOString()),
        return_note: typeof metadata.return_note === 'string' ? metadata.return_note : null,
        return_event_id: source.id,
        return_deleted: deleted,
    };
    await tx.it_asset_assignments.upsert({
        where: { id },
        create: {
            id, asset_id: source.entity_id, employee_id: metadata.employee_id,
            ...(!assigned ? { assigned_at: day(metadata.assigned_at) } : {}),
            ...fields,
        },
        update: fields,
    });
}
