import { useUiText } from '@/hooks/useUiText';
import { ASSET_STATUS_CONFIG } from '../../constants';
import type { AssetHistoryEvent, ITAsset } from '../../types';

/** Movement fields use saved values; Specs reflects the asset's latest editable specifications. */
export function MovementAssetInfo({ asset, snapshot, branchName, fallbackStatus, showStatus = true }: {
    asset: ITAsset; snapshot?: AssetHistoryEvent['metadata']; branchName?: string; fallbackStatus: string;
    showStatus?: boolean;
}) {
    const $ui = useUiText();
    const saved = (key: keyof NonNullable<AssetHistoryEvent['metadata']>, fallback?: string | null) =>
        snapshot && Object.hasOwn(snapshot, key) ? String(snapshot[key] ?? '') : fallback;
    const status = saved('asset_status', fallbackStatus) || '';
    const model = saved('branch_model', saved('asset_name', asset.branch_model || asset.name))?.trim();
    const brand = saved('brand', asset.brand)?.trim();
    const brandModel = brand && brand !== '—' ? `${model || '—'} (${brand})` : model;
    const fields = [
        ['Business Unit (BU)', saved('asset_branch_name', asset.branches?.name || branchName)],
        ['Model', brandModel],
        ['Serial Number', saved('serial_number', asset.serial_number)],
        ['Use For', saved('use_for', asset.use_for)],
        ['Condition', saved('condition', asset.condition)],
        ['Asset Tag ID', saved('asset_tag', asset.asset_tag)],
        ['Physical Location', saved('site', asset.site)],
        ['Status', $ui(ASSET_STATUS_CONFIG[status]?.label || status)],
    ];
    const details = [['Specs', asset.specs], ['Accessory', saved('accessory', asset.description)]];
    return <>
    <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-5">
        {fields.filter(([label]) => showStatus || label !== 'Status').map(([label, value]) => <div key={label} className="flex min-w-0 flex-col">
            <dt className="order-2 mt-1 text-xs text-muted-foreground">{$ui(label)}</dt>
            <dd className={`break-words text-sm text-foreground ${label === 'Status' ? 'font-medium' : ''}`}>{value || '—'}</dd>
        </div>)}
    </dl>
    <dl className="mt-4 grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
        {details.map(([label, value]) => <div key={label}
            className="w-full min-w-0 break-words rounded-lg border border-border bg-muted/20 p-4">
            <dt className="mb-2 font-normal text-primary">{$ui(label)}</dt>
            <dd className="whitespace-pre-wrap font-normal text-foreground">{value || '—'}</dd>
        </div>)}
    </dl>
    </>;
}
