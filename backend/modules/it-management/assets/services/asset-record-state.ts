import type { audit_logs, Prisma } from '@prisma/client';

export async function resolveAssetRecord(tx: Prisma.TransactionClient, source: audit_logs) {
    const changes = await tx.audit_logs.findMany({
        where: { module: 'it', entity_type: 'it_asset_record', entity_id: source.id },
    });
    let revision = source.id;
    let metadata = (source.metadata ?? {}) as Record<string, unknown>;
    let deleted = false;
    const seen = new Set<string>();
    while (!seen.has(revision)) {
        seen.add(revision);
        const change = changes.find(
            (event) => (event.metadata as Record<string, unknown> | null)?.previous_revision === revision,
        );
        if (!change) break;
        revision = change.id;
        metadata = { ...metadata, ...(change.metadata as Record<string, unknown> | null) };
        deleted = change.action === 'Record Deleted';
    }
    return { revision, metadata, deleted };
}

export function effectiveRecordDate(source: audit_logs, metadata: Record<string, unknown>) {
    if (typeof metadata.effective_date === 'string') return metadata.effective_date;
    if (source.action === 'Assigned' && typeof metadata.assigned_at === 'string')
        return metadata.assigned_at.slice(0, 10);
    return source.created_at.toISOString().slice(0, 10);
}

/** True when an edit replaced this record, so the asset state it caused was undone. */
export function isRevertedRecord(record: { deleted: boolean; metadata: Record<string, unknown> }) {
    return record.deleted && record.metadata.reverted === true;
}
