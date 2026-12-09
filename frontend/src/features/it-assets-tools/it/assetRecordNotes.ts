import type { AssetHistoryEvent } from './types';

/** Normalize each snapshot before merging revisions, preserving explicit clears. */
export function normalizeAssetNoteFields(value: AssetHistoryEvent['metadata']): NonNullable<AssetHistoryEvent['metadata']> {
    const metadata = { ...value };
    const legacy = value as Record<string, unknown> | null | undefined;
    for (const [key, oldKey] of [['assign_note', 'assignment_verification_notes'], ['return_note', 'return_verification_notes']] as const) {
        if (!Object.hasOwn(metadata, key) && legacy && Object.hasOwn(legacy, oldKey)) {
            metadata[key] = typeof legacy[oldKey] === 'string' ? legacy[oldKey] as string : null;
        }
    }
    return metadata;
}
