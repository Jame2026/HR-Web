import type { AssetHistoryEvent, Branch, ITAsset } from '../../types';

/** Load transfer snapshots, including corrections and records hidden from the movement timeline. */
export function getAssetTransfers(events: AssetHistoryEvent[], history: AssetHistoryEvent[]) {
    return events.filter(event => event.action === 'Status Change' && !!event.metadata?.status_type)
        .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
        .map(event => {
            let revision = event.id;
            let metadata = { ...event.metadata };
            const seen = new Set<string>();
            while (!seen.has(revision)) {
                seen.add(revision);
                const change = history.find(item => item.action === 'Record Updated' &&
                    item.metadata?.record_id === event.id && item.metadata.previous_revision === revision);
                if (!change) break;
                metadata = { ...metadata, ...change.metadata };
                revision = change.id;
            }
            return { ...event, metadata, revision };
        });
}

/** Inventory stores destinations immediately. Walk back transfers that have yet to take effect. */
export function getEffectiveAssetLocation(asset: ITAsset, transfers: ReturnType<typeof getAssetTransfers>, today: string) {
    let location = { branchId: asset.branch_id, branchName: asset.branches?.name, site: asset.site };
    for (const { metadata } of transfers) {
        if (!metadata.effective_date || metadata.effective_date.slice(0, 10) <= today ||
            !Object.hasOwn(metadata, 'from_branch_id') || !Object.hasOwn(metadata, 'from_site') ||
            location.branchId !== metadata.to_branch_id ||
            (location.site ?? '') !== (metadata.to_site ?? '')) break;
        location = {
            branchId: metadata.from_branch_id ?? null,
            branchName: metadata.from_branch_name ?? undefined,
            site: metadata.from_site,
        };
    }
    return location;
}

/** Project the register's display and export fields without changing assets used by actions. */
export function getInventoryAssetsForDisplay(assets: ITAsset[], history: AssetHistoryEvent[], branches: Branch[], today: string) {
    const transfersByAsset = new Map<string, AssetHistoryEvent[]>();
    for (const event of history) {
        if (!event.entity_id || event.action !== 'Status Change' || !event.metadata?.status_type) continue;
        const transfers = transfersByAsset.get(event.entity_id) ?? [];
        transfers.push(event);
        transfersByAsset.set(event.entity_id, transfers);
    }
    return assets.map(asset => {
        const events = transfersByAsset.get(asset.id);
        if (!events) return asset;
        const location = getEffectiveAssetLocation(asset, getAssetTransfers(events, history), today);
        if (location.branchId === asset.branch_id && location.site === asset.site) return asset;
        const branch = branches.find(item => item.id === location.branchId);
        const name = location.branchName || branch?.name || (location.branchId === asset.branch_id ? asset.branches?.name : '');
        return {
            ...asset,
            branch_id: location.branchId,
            branches: name ? { id: location.branchId ?? undefined, name } : null,
            site: location.site,
        };
    });
}
