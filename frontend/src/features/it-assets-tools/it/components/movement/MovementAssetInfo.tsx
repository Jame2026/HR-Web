import { useUiText } from '@/hooks/useUiText';
import { ASSET_STATUS_CONFIG } from '../../constants';
import type { AssetHistoryEvent, ITAsset } from '../../types';
import { useId, useLayoutEffect, useRef, useState } from 'react';

function ExpandableDetail({ label, value }: { label: string; value?: string | null }) {
    const $ui = useUiText();
    const text = value || '—';
    const textId = useId();
    const probe = useRef<HTMLSpanElement>(null);
    const [expanded, setExpanded] = useState(false);
    const [overflows, setOverflows] = useState(false);

    useLayoutEffect(() => {
        const element = probe.current;
        if (!element) return;
        let active = true;
        const measure = () => setOverflows(element.scrollWidth > element.clientWidth + 1);
        setExpanded(false);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        document.fonts.ready.then(() => { if (active) measure(); });
        return () => { active = false; observer.disconnect(); };
    }, [text]);

    return <div className="flex w-full min-w-0 flex-col">
        <dt className="mb-1 font-normal text-muted-foreground">{$ui(label)}</dt>
        <dd className="relative flex min-w-0 items-start gap-3 font-normal text-foreground">
            <span ref={probe} aria-hidden="true" className="pointer-events-none invisible absolute inset-x-0 top-0 overflow-hidden whitespace-nowrap">{text}</span>
            <span id={textId} className={`min-w-0 flex-1 ${expanded ? 'whitespace-pre-wrap break-words' : 'truncate'}`}>{text}</span>
            {overflows && <button type="button" aria-expanded={expanded} aria-controls={textId}
                onClick={() => setExpanded((current) => !current)}
                className="shrink-0 rounded-lg border border-border bg-muted/40 px-2 py-0.5 text-xs !font-normal text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {$ui(expanded ? 'Less' : 'More')}
            </button>}
        </dd>
    </div>;
}

/** Movement fields use saved values; Specs reflects the asset's latest editable specifications. */
export function MovementAssetInfo({ asset, snapshot, branchName, fallbackStatus, showStatus = true, extraFields = [] }: {
    asset: ITAsset; snapshot?: AssetHistoryEvent['metadata']; branchName?: string; fallbackStatus: string;
    showStatus?: boolean;
    /** Extra label/value pairs appended to the grid (e.g. the Transfer value on a Change Status card). */
    extraFields?: Array<[string, string]>;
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
        ...extraFields,
    ];
    const details = [['Specs', asset.specs], ['Accessory', saved('accessory', asset.description)]];
    return <>
    <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-5">
        {fields.filter(([label]) => showStatus || label !== 'Status').map(([label, value]) => <div key={label} className="flex min-w-0 flex-col">
            <dt className="order-2 mt-1 text-xs text-muted-foreground">{$ui(label)}</dt>
            <dd className={`break-words text-sm text-foreground ${label === 'Status' ? 'font-medium' : ''}`}>{value || '—'}</dd>
        </div>)}
    </dl>
    <dl className="mt-4 grid grid-cols-1 gap-4 text-sm">
        {details.map(([label, value]) => <ExpandableDetail key={label} label={label} value={value} />)}
    </dl>
    </>;
}
