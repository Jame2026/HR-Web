import { useUiText } from '@/hooks/useUiText';
import { ASSET_STATUS_CONFIG } from '../../constants';
import type { AssetHistoryEvent, ITAsset } from '../../types';

/** Prefer saved values, including explicit empty values; older records fall back to the asset. */
export function MovementAssetInfo({ asset, snapshot, branchName, fallbackStatus, showStatus = true }: {
    asset: ITAsset; snapshot?: AssetHistoryEvent['metadata']; branchName?: string; fallbackStatus: string;
    showStatus?: boolean;
}) {
    const $ui = useUiText();
    const saved = (key: keyof NonNullable<AssetHistoryEvent['metadata']>, fallback?: string | null) =>
        snapshot && Object.hasOwn(snapshot, key) ? String(snapshot[key] ?? '') : fallback;
    const status = saved('asset_status', fallbackStatus) || '';
    const brandModel = [
        saved('brand', asset.brand),
        saved('branch_model', saved('asset_name', asset.branch_model || asset.name)),
    ].filter((value) => value?.trim() && value.trim() !== '—').join(' · ');
    const categoryType = [
        saved('asset_category', asset.category),
        saved('asset_type', asset.type),
    ].filter((value) => value?.trim() && value.trim() !== '—').join(' · ');
    const fields = [
        ['Business Unit (BU)', saved('asset_branch_name', asset.branches?.name || branchName)],
        ['Brand / Asset Model', brandModel],
        ['Serial Number', saved('serial_number', asset.serial_number)],
        ['Use For', saved('use_for', asset.use_for)],
        ['Specs', saved('specs', asset.specs)],
        ['Category / Type', categoryType],
        ['Asset Tag ID', saved('asset_tag', asset.asset_tag)],
        ['Physical Location / Branch', saved('site', asset.site)],
        ['Condition', saved('condition', asset.condition)],
        ['Status', $ui(ASSET_STATUS_CONFIG[status]?.label || status)],
        ['Accessory', saved('accessory', asset.description)],
    ];
    return <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-5">
        {fields.filter(([label]) => showStatus || label !== 'Status').map(([label, value]) => <div key={label} className="flex min-w-0 flex-col">
            <dt className="order-2 mt-1 text-xs text-muted-foreground">{$ui(label)}</dt>
            <dd className={`break-words text-sm text-foreground ${label === 'Status' ? 'font-medium' : ''}`}>{value || '—'}</dd>
        </div>)}
    </dl>;
}
