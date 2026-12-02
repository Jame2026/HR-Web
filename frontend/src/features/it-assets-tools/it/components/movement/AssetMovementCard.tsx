import { useUiText } from '@/hooks/useUiText';
import { useStorageImage } from '@/hooks/useStorageImage';
import { ASSET_STATUS_CONFIG } from '../../constants';
import { formatRecordDate, personName } from '../assignments/assignmentRecords';
import type { AssetMovement } from './assetMovement';
import { MovementAssetInfo } from './MovementAssetInfo';

export type MovementAction = 'assign' | 'return' | 'plan' | 'cancel';

function Info({ label, value }: { label: string; value?: string | null }) {
    const $ui = useUiText();
    return <div className="flex min-w-0 flex-col"><dt className="order-2 mt-1 text-xs text-muted-foreground">{$ui(label)}</dt>
        <dd className="break-words text-sm text-foreground">{value || '—'}</dd></div>;
}

export function AssetMovementCard({ movement, branchName, canManage, onCancelPlan, onDeleteStatusChange }: {
    movement: AssetMovement; branchName?: string; canManage: boolean;
    /** Cancels the pending 'next recipient' plan. */
    onCancelPlan: (movement: AssetMovement) => void;
    /** Deletes a Change Status record from the history (asset managers). */
    onDeleteStatusChange?: (eventId: string) => void;
}) {
    const $ui = useUiText();
    const { asset, registration, cycles, pending, unmatchedReturns, statusChanges, eventTimes } = movement;
    // Keep previous values: a card dated before a Change Status shows the BU/site the asset had then,
    // taken from the 'from' side of the first change after it. Values saved on the record still win.
    const changesOldestFirst = [...statusChanges].sort((a, b) => a.created_at.localeCompare(b.created_at));
    const valuesAt = (when?: string | null): NonNullable<typeof registration>['metadata'] => {
        const next = when ? changesOldestFirst.find((event) => event.created_at > when) : undefined;
        const meta = next?.metadata;
        return {
            ...(meta?.from_branch_name ? { asset_branch_name: meta.from_branch_name } : {}),
            ...(meta?.from_site ? { site: meta.from_site } : {}),
        };
    };
    // The current holder's card shows where the asset is now (latest BU and site), not where it was assigned.
    const currentValues = (snapshot: NonNullable<typeof registration>['metadata']) => {
        const rest = { ...snapshot };
        delete rest.site;
        delete rest.asset_branch_name;
        return rest;
    };
    const photo = useStorageImage(asset.photo_url);
    const current = cycles.find((cycle) => cycle.current);
    const orderedCycles = [...cycles].sort((a, b) => Number(b.current) - Number(a.current) || b.assignment.date.localeCompare(a.assignment.date));
    const orderedReturns = [...unmatchedReturns].sort((a, b) => b.date.localeCompare(a.date));
    // Holders, unmatched returns, status changes, a pending plan and the registration.
    const recordCount = orderedCycles.length + orderedReturns.length + statusChanges.length + (pending ? 1 : 0) + 1;
    const registrationStatus = registration?.metadata?.asset_status ??
        (registration ? (registration.metadata?.employee_id ? 'active' : 'inventory') : asset.status);
    const registrationStatusStyle = ASSET_STATUS_CONFIG[registrationStatus];
    const model = asset.branch_model || asset.name;
    const brand = asset.brand?.trim();
    const cost = asset.price == null ? null : `${asset.price_currency || 'USD'} ${Number(asset.price).toFixed(2)}`;
    const fields = [
        ['Model', brand && brand !== '—' ? `${model} (${brand})` : model],
        ['Asset Tag ID', asset.asset_tag], ['Asset Cost', cost],
        ['Condition', asset.condition], ['Use For', asset.use_for], ['Serial Number', asset.serial_number],
    ];
    return <article className="min-w-0 space-y-6">
        <section aria-labelledby="movement-asset-info" className="rounded-lg border border-border bg-card p-4 sm:p-6">
            <h2 id="movement-asset-info" className="mb-4 !text-xs !font-bold uppercase tracking-wider text-primary">{$ui('ASSET INFO')}</h2>
            <div className="flex flex-col items-start gap-6 pt-1 md:flex-row">
            <div className="flex aspect-[15/16] w-full max-w-[300px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/30 md:w-[300px]">
                {photo ? <img src={photo} alt={model} className="size-full object-contain" /> : <i className="ri-image-line text-5xl text-muted-foreground" aria-hidden="true" />}
            </div>
            <dl className="grid w-full min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2 md:self-center xl:grid-cols-3">
                {fields.map(([label, value]) => <div key={label} className="flex min-w-0 flex-col">
                    <dt className="order-2 mt-1 text-sm font-normal text-muted-foreground">{$ui(label)}</dt>
                    <dd className="break-words text-lg font-normal text-foreground sm:text-xl">{value || '—'}</dd>
                </div>)}
            </dl>
            </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-sm"><span className="text-muted-foreground">{$ui('Current holder')}: </span>
                <span className="font-medium">{current?.assignment.employeeName || personName(asset.employees) || (asset.employee_id ? $ui('Unknown') : $ui('Unassigned'))}</span></p>
        </div>
        </section>
        <section aria-labelledby="movement-record-info" className="min-w-0 rounded-lg border border-border bg-card p-4 sm:p-6">
            <div className="flex flex-col justify-between gap-3 border-b border-border pb-3 xl:flex-row xl:items-center">
                <h2 id="movement-record-info" className="shrink-0 !text-sm !font-bold uppercase tracking-wider text-sky-600">
                    {$ui('MOVEMENT INFO')} <span>({$ui('{{value0}} Records', { value0: recordCount })})</span>
                </h2>
            </div>
            <ol className="mt-4 space-y-6" aria-label={$ui('Movement journey')}>
                {orderedCycles.map(({ assignment, returned, current }) => <li key={assignment.id}
                    className={`rounded-lg border border-border border-l-4 p-4 ${current ? 'border-l-[#0284c7]' : 'border-l-slate-300'}`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                        <h3 className="font-semibold">{assignment.employeeName}</h3>
                        <span className="text-muted-foreground">{$ui('Assigned')}: {formatRecordDate(assignment.date)}</span>
                        {returned ? <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal shadow-2xs">{$ui('Returned')}: {formatRecordDate(returned.date)}</span>
                            : current ? <span className="rounded bg-[#0284c7] px-1.5 py-0.5 text-[10px] font-normal text-white shadow-2xs">{$ui('Current')}</span>
                                : <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground shadow-2xs">{$ui('Return not recorded')}</span>}
                    </div>
                    <div className="mt-4 border-t border-border">
                        <MovementAssetInfo asset={asset} branchName={branchName} fallbackStatus="active" showStatus={false}
                            snapshot={current ? currentValues(assignment.assetSnapshot)
                                : { ...valuesAt(eventTimes.get(assignment.sourceId ?? assignment.id)), ...assignment.assetSnapshot }} />
                    </div>
                    {(assignment.remark || returned?.remark) && <section aria-label={$ui('Remarks')} className="mt-4">
                        <h4 className="mb-3 text-base font-semibold text-foreground">{$ui('Remarks')}</h4>
                        <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm sm:grid-cols-[max-content_minmax(0,1fr)]">
                        {assignment.remark && <>
                            <dt className="break-words font-normal text-muted-foreground">{$ui('At assignment')}:</dt>
                            <dd className="min-w-0 whitespace-pre-wrap break-words text-foreground">{assignment.remark}</dd>
                        </>}
                        {returned?.remark && <>
                            <dt className="break-words font-normal text-muted-foreground">{$ui('At return')}:</dt>
                            <dd className="min-w-0 whitespace-pre-wrap break-words text-foreground">{returned.remark}</dd>
                        </>}
                        </dl>
                    </section>}
                </li>)}
                {orderedReturns.map((record) => <li key={record.id} className="rounded-lg border border-border border-l-4 border-l-slate-300 p-4 text-sm">
                    <p className="font-medium">{record.employeeName} <span className="ml-2 font-normal text-muted-foreground">{$ui('Returned')}: {formatRecordDate(record.date)}</span></p>
                    <p className="mt-2 text-xs text-muted-foreground">{$ui('Assignment date not recorded')}</p>
                    {record.remark && <p className="mt-2 whitespace-pre-wrap break-words text-xs">{$ui('Remarks')}: {record.remark}</p>}
                </li>)}
                {statusChanges.map((event) => {
                    const meta = event.metadata;
                    const from = [meta?.from_branch_name, meta?.from_site].filter(Boolean).join(' · ') || '—';
                    const to = [meta?.to_branch_name, meta?.to_site].filter(Boolean).join(' · ') || '—';
                    return <li key={event.id} className="rounded-lg border border-border border-l-4 border-l-amber-500 p-4">
                        <div className="flex flex-wrap items-center gap-3 border-b border-border pb-3 text-sm">
                            <h3 className="font-semibold">{$ui(meta?.status_type || 'Change Status')}</h3>
                            <span className="text-muted-foreground">{$ui('Effective Date')}: {formatRecordDate(meta?.effective_date || event.created_at)}</span>
                            <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-normal text-white shadow-2xs">{$ui('Change Status')}</span>
                        </div>
                        {/* Same card as an assignment; BU and Physical Location show the values after the change. */}
                        <MovementAssetInfo asset={asset} branchName={branchName} fallbackStatus={asset.status} showStatus={false}
                            snapshot={{
                                ...(meta?.to_branch_name ? { asset_branch_name: meta.to_branch_name } : {}),
                                ...(meta?.to_site ? { site: meta.to_site } : {}),
                            }}
                            extraFields={[['Transfer', `${from} → ${to}`]]} />
                        {(meta?.remark || (canManage && onDeleteStatusChange)) && <section aria-label={$ui('Remarks')} className="mt-4">
                            {meta?.remark && <h4 className="mb-3 text-base font-semibold text-foreground">{$ui('Remarks')}</h4>}
                            <div className="flex items-start justify-between gap-4">
                                {meta?.remark && <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm">{meta.remark}</p>}
                                {canManage && onDeleteStatusChange && <button type="button" onClick={() => onDeleteStatusChange(event.id)}
                                    className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-ring">
                                    <i className="ri-delete-bin-line" aria-hidden="true" />{$ui('Delete')}
                                </button>}
                            </div>
                        </section>}
                    </li>;
                })}
                {pending && <li className="rounded-lg border border-border border-l-4 border-l-sky-500 p-4">
                    <div className="flex flex-wrap items-center gap-3 text-sm"><h3 className="font-semibold">{pending.metadata?.employee_name || '—'}</h3>
                        <span className="text-muted-foreground">{$ui('Planned assignment')}: {formatRecordDate(pending.metadata?.effective_date || '')}</span>
                        <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-normal text-sky-700 shadow-2xs">{$ui('Pending')}</span>
                        {canManage && <button className="ml-auto text-xs text-destructive hover:underline" onClick={() => onCancelPlan(movement)}>{$ui('Cancel plan')}</button>}
                    </div>
                    <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Info label="Physical Location" value={pending.metadata?.site} />
                        <Info label="Recorded by" value={pending.actor_name} />
                    </dl>
                    {pending.metadata?.remark && <p className="mt-4 whitespace-pre-wrap break-words text-xs text-muted-foreground">{$ui('Remarks')}: {pending.metadata.remark}</p>}
                </li>}
                <li className="rounded-lg border border-border border-l-4 border-l-primary p-4">
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold">{$ui('Registered')}</h3>
                            <span className="text-muted-foreground">{formatRecordDate(registration?.created_at || asset.created_at || '')}</span>
                            <span className={`rounded px-2 py-1 text-xs font-medium ${registrationStatusStyle ? `${registrationStatusStyle.bg} ${registrationStatusStyle.text}` : 'bg-muted text-muted-foreground'}`}>
                                {$ui(registrationStatusStyle?.label || registrationStatus || '—')}
                            </span>
                        </div>
                    </div>
                    <MovementAssetInfo asset={asset} branchName={branchName}
                        snapshot={{ ...valuesAt(registration?.created_at), ...registration?.metadata }}
                        fallbackStatus={registrationStatus} showStatus={false} />
                    <p className="mt-4 whitespace-pre-wrap break-words text-sm">
                        <span className="text-muted-foreground">{$ui('Remarks')}: </span>
                        {registration?.metadata?.remark || '—'}
                    </p>
                </li>
            </ol>
        </section>
    </article>;
}
