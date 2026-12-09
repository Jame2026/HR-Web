import { useUiText } from '@/hooks/useUiText';
import { ASSET_STATUS_CONFIG } from '../../constants';
import type { AssetHistoryEvent, ITAsset } from '../../types';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function ExpandableDetail({ label, value, labelClassName = 'font-normal text-muted-foreground', inline = false }: { label: string; value?: string | null; labelClassName?: string; inline?: boolean }) {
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

    return <div className={inline ? 'grid w-full min-w-0 grid-cols-[8.5rem_minmax(0,1fr)] items-start gap-3' : 'flex w-full min-w-0 flex-col'}>
        <dt className={`${inline ? '' : 'mb-1'} ${labelClassName}`}>{$ui(label)}{inline ? ':' : ''}</dt>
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

/** Historical cards prefer saved values; older snapshots fall back to current asset fields. */
export function MovementAssetInfo({ asset, snapshot, branchName, fallbackStatus, showStatus = true, extraFields = [], detailsAside }: {
    asset: ITAsset; snapshot?: AssetHistoryEvent['metadata']; branchName?: string; fallbackStatus: string;
    showStatus?: boolean;
    /** Extra label/value pairs appended to the grid (e.g. the Transfer value on a Change Status card). */
    extraFields?: Array<[string, string]>;
    detailsAside?: ReactNode;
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
    const conditionNotes = saved('condition_notes', asset.condition_notes);
    const details = [['Specs', saved('specs', asset.specs)], ['Accessory', saved('accessory', asset.description)]];
    return <>
    <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-5">
        {fields.filter(([label]) => showStatus || label !== 'Status').map(([label, value]) => <div key={label} className="flex min-w-0 flex-col">
            <dt className="order-2 mt-1 text-xs text-muted-foreground">{$ui(label)}</dt>
            <dd className={`break-words text-sm text-foreground ${label === 'Status' ? 'font-medium' : ''}`}>{value || '—'}</dd>
        </div>)}
        {conditionNotes && <ExpandableDetail label="Condition Notes" value={conditionNotes} />}
    </dl>
    <div className={`mt-4 grid min-w-0 grid-cols-1 gap-x-6 gap-y-4 group-data-[expanded=false]/movement:hidden ${detailsAside ? 'lg:grid-cols-5' : ''}`}>
        <dl className={`grid min-w-0 grid-cols-1 content-start gap-4 text-sm ${detailsAside ? 'lg:col-span-2' : ''}`}>
            {details.map(([label, value]) => <ExpandableDetail key={label} label={label} value={value} />)}
        </dl>
        {detailsAside && <div className="min-w-0 lg:col-span-3">{detailsAside}</div>}
    </div>
    </>;
}
