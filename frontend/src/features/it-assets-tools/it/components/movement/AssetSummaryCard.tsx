import type { ReactNode } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { useStorageImage } from '@/hooks/useStorageImage';
import type { ITAsset } from '../../types';

export type AssetSummaryField = [label: string, value?: string | null];

/** Basic asset fields shown on every asset summary card. */
function assetSummaryFields(asset: ITAsset): AssetSummaryField[] {
    const model = asset.branch_model?.trim() || asset.name;
    const brand = asset.brand?.trim();
    const cost = asset.price == null ? null : `${asset.price_currency || 'USD'} ${Number(asset.price).toFixed(2)}`;
    return [
        ['Model', brand && brand !== '—' ? `${model} (${brand})` : model],
        ['Asset Tag ID', asset.asset_tag], ['Asset Cost', cost],
        ['Condition', asset.condition], ['Use For', asset.use_for], ['Serial Number', asset.serial_number],
    ];
}

/**
 * Asset photo beside a grid of its details (Asset Movement detail, Asset Change Status).
 * `extraFields` are added after the basic fields; `footer` sits under a divider.
 */
export function AssetSummaryCard({ asset, extraFields = [], footer }: {
    asset: ITAsset;
    extraFields?: AssetSummaryField[];
    footer?: ReactNode;
}) {
    const $ui = useUiText();
    const photo = useStorageImage(asset.photo_url);
    const model = asset.branch_model?.trim() || asset.name;
    const fields = [...assetSummaryFields(asset), ...extraFields];
    return <>
        <div className="flex flex-col items-start gap-6 pt-1 md:flex-row">
            <div className="flex aspect-[15/16] w-full max-w-[300px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/30 md:w-[300px]">
                {photo ? <img src={photo} alt={model} className="size-full object-contain" /> : <i className="ri-image-line text-5xl text-muted-foreground" aria-hidden="true" />}
            </div>
            <dl className="grid w-full min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 md:self-center xl:grid-cols-3">
                {fields.map(([label, value]) => <div key={label} className="flex min-w-0 flex-col">
                    <dt className="order-2 mt-0.5 text-xs font-normal text-muted-foreground">{$ui(label)}</dt>
                    <dd className="break-words text-sm font-medium text-foreground sm:text-base">{value || '—'}</dd>
                </div>)}
            </dl>
        </div>
        {footer && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">{footer}</div>}
    </>;
}
