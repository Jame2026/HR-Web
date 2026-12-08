/**
 * A correction inherits visibility from its source event, regardless of its recorded BU.
 */
export function includeVisibleAssetCorrections<
    T extends { id: string; entity_id: string | null; entity_type: string | null }
>(history: T[], visible: T[]): T[] {
    const visibleIds = new Set(visible.map((event) => event.id));
    const sources = new Set(
        visible.filter((event) => event.entity_type === 'it_asset').map((event) => event.id)
    );
    return history.filter(
        (event) =>
            visibleIds.has(event.id) ||
            (event.entity_type === 'it_asset_record' && !!event.entity_id && sources.has(event.entity_id))
    );
}
