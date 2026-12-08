import { assetAssignmentView } from './asset-assignment-view.js';
import type { audit_logs, Prisma } from '@prisma/client';

/**
 * Normalizes legacy handover note keys without replacing explicit current values.
 */
function normalizeNoteFields(value: unknown): Record<string, unknown> {
    const metadata = { ...(value as Record<string, unknown> | null) };
    for (const [key, legacy] of [
        ['assign_note', 'assignment_verification_notes'],
        ['return_note', 'return_verification_notes'],
    ]) {
        if (!Object.hasOwn(metadata, key) && Object.hasOwn(metadata, legacy))
            metadata[key] = metadata[legacy];
        delete metadata[legacy];
    }
    return metadata;
}

/**
 * Follows audit revisions and overlays persisted handover fields without changing source evidence.
 */
export async function resolveAssetRecord(
    tx: Prisma.TransactionClient,
    source: audit_logs,
    useStoredNotes = true
) {
    const changes = await tx.audit_logs.findMany({
        where: { module: 'it', entity_type: 'it_asset_record', entity_id: source.id },
    });
    let revision = source.id;
    let metadata = normalizeNoteFields(source.metadata);
    let deleted = false;
    const seen = new Set<string>();
    while (!seen.has(revision)) {
        seen.add(revision);
        const change = changes.find(
            (event) => (event.metadata as Record<string, unknown> | null)?.previous_revision === revision
        );
        if (!change) break;
        revision = change.id;
        metadata = { ...metadata, ...normalizeNoteFields(change.metadata) };
        deleted = change.action === 'Record Deleted';
    }
    if (useStoredNotes && ['Assigned', 'Returned'].includes(source.action)) {
        const assignment = await tx.it_asset_assignments.findFirst({
            where:
                source.action === 'Assigned'
                    ? { assignment_event_id: source.id }
                    : { return_event_id: source.id },
            select: {
                id: true,
                employee_id: true,
                assigned_at: true,
                returned_at: true,
                assign_note: true,
                return_note: true,
            },
        });
        if (assignment) {
            const { effective_date, ...fields } = assetAssignmentView(
                assignment,
                source.action === 'Returned'
            );
            Object.assign(metadata, fields, { employee_id: assignment.employee_id });
            if (effective_date) metadata.effective_date = effective_date;
        }
    }
    return { revision, metadata, deleted };
}

/**
 * Reads the corrected effective date and falls back to historical assignment or event dates.
 */
export function effectiveRecordDate(source: audit_logs, metadata: Record<string, unknown>) {
    if (typeof metadata.effective_date === 'string') return metadata.effective_date;
    if (source.action === 'Assigned' && typeof metadata.assigned_at === 'string')
        return metadata.assigned_at.slice(0, 10);
    return source.created_at.toISOString().slice(0, 10);
}

/**
 * True when an edit replaced this record, so the asset state it caused was undone.
 */
export function isRevertedRecord(record: { deleted: boolean; metadata: Record<string, unknown> }) {
    return record.deleted && record.metadata.reverted === true;
}
