import type { AssetRecordAttachment } from '../../types';

/** Validates raw metadata attachments to safe `{ name, url }` entries. */
export function parseRecordAttachments(raw: unknown): AssetRecordAttachment[] {
    if (!Array.isArray(raw)) return [];
    return raw.filter(
        (item): item is AssetRecordAttachment =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as AssetRecordAttachment).name === 'string' &&
            typeof (item as AssetRecordAttachment).url === 'string' &&
            /^https?:\/\//i.test((item as AssetRecordAttachment).url),
    );
}

export function sameRecordAttachments(a: AssetRecordAttachment[], b: AssetRecordAttachment[]): boolean {
    return a.length === b.length && a.every((item, index) => item.name === b[index]?.name && item.url === b[index]?.url);
}

