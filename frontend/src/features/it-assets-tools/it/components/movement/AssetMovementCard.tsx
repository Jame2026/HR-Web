import { useUiText } from '@/hooks/useUiText';
import { useStorageImage } from '@/hooks/useStorageImage';
import { ASSET_STATUS_CONFIG } from '../../constants';
import { formatRecordDate, personName } from '../assignments/assignmentRecords';
import type { AssetMovement } from './assetMovement';
import { useState } from 'react';
import { MovementAssetInfo } from './MovementAssetInfo';

export type MovementAction = 'assign' | 'return' | 'plan' | 'cancel';

function Info({ label, value }: { label: string; value?: string | null }) {
    const $ui = useUiText();
    return <div className="flex min-w-0 flex-col"><dt className="order-2 mt-1 text-xs text-muted-foreground">{$ui(label)}</dt>
        <dd className="break-words text-sm text-foreground">{value || '—'}</dd></div>;
}

export function AssetMovementCard({ movement, branchName, canManage, onAction }: {
    movement: AssetMovement; branchName?: string; canManage: boolean;
    onAction: (action: MovementAction, movement: AssetMovement) => void;
}) {
    const $ui = useUiText();
    const { asset, registration, cycles, pending, unmatchedReturns } = movement;
    const photo = useStorageImage(asset.photo_url);
    const current = cycles.find((cycle) => cycle.current);
    const orderedCycles = [...cycles].sort((a, b) => Number(b.current) - Number(a.current) || b.assignment.date.localeCompare(a.assignment.date));
    const orderedReturns = [...unmatchedReturns].sort((a, b) => b.date.localeCompare(a.date));
    const [selectedRecord, setSelectedRecord] = useState<string | null>(null);
    const records = [
        ...orderedCycles.map(({ assignment }) => ({ id: assignment.id, label: assignment.employeeName, date: assignment.date })),
        ...orderedReturns.map((record) => ({ id: record.id, label: `${record.employeeName} · ${$ui('Returned')}`, date: record.date })),
        ...(pending ? [{ id: pending.id, label: `${pending.metadata?.employee_name || '—'} · ${$ui('Pending')}`, date: pending.metadata?.effective_date || '' }] : []),
        { id: 'registered', label: $ui('Registered'), date: registration?.created_at || asset.created_at || '' },
    ];
    const activeRecord = records.some((record) => record.id === selectedRecord) ? selectedRecord : null;
    const visible = (id: string) => activeRecord === null || activeRecord === id;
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
    const button = 'inline-flex items-center gap-1.5 rounded-lg border border-input bg-card px-3 py-2 text-sm font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring';
    const recordButton = 'rounded-lg px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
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
            {canManage && <div className="flex flex-wrap gap-2">
                {asset.employee_id && <button className={button} onClick={() => onAction('return', movement)}>{$ui('Return Asset')}</button>}
                {!asset.employee_id && asset.status === 'inventory' && <button className={`${button} !border-primary !bg-primary !text-primary-foreground`} onClick={() => onAction('assign', movement)}>
                    {$ui(pending ? 'Assign to next recipient' : 'Assign Asset')}</button>}
                {['inventory', 'active'].includes(asset.status) && <button className={button} onClick={() => onAction('plan', movement)}>{$ui(pending ? 'Change next recipient' : 'Plan next recipient')}</button>}
            </div>}
        </div>
        </section>
        <section aria-labelledby="movement-record-info" className="min-w-0 rounded-lg border border-border bg-card p-4 sm:p-6">
            <div className="flex flex-col justify-between gap-3 border-b border-border pb-3 xl:flex-row xl:items-center">
                <h2 id="movement-record-info" className="shrink-0 !text-sm !font-bold uppercase tracking-wider text-sky-600">
                    {$ui('MOVEMENT INFO')} <span>({$ui('{{value0}} Records', { value0: records.length })})</span>
                </h2>
                <div role="group" aria-label={$ui('Select movement record')} className="flex flex-wrap items-center gap-1.5">
                    {records.map((record) => <button key={record.id} type="button" aria-pressed={activeRecord === record.id}
                        onClick={() => setSelectedRecord(record.id)}
                        className={`${recordButton} ${activeRecord === record.id ? 'bg-primary font-semibold text-primary-foreground' : 'bg-muted text-foreground hover:bg-accent'}`}>
                        {record.label} ({formatRecordDate(record.date)})
                    </button>)}
                    <button type="button" aria-pressed={activeRecord === null} onClick={() => setSelectedRecord(null)}
                        className={`${recordButton} ${activeRecord === null ? 'bg-primary font-semibold text-primary-foreground' : 'bg-muted text-foreground hover:bg-accent'}`}>
                        {$ui('View All')}
                    </button>
                </div>
            </div>
            <ol className="mt-4 space-y-6" aria-label={$ui('Movement journey')}>
                {orderedCycles.filter(({ assignment }) => visible(assignment.id)).map(({ assignment, returned, current }) => <li key={assignment.id}
                    className={`rounded-lg border border-border border-l-4 p-4 ${current ? 'border-l-emerald-500' : 'border-l-slate-300'}`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                        <h3 className="font-semibold">{assignment.employeeName}</h3>
                        <span className="text-muted-foreground">{$ui('Assigned')}: {formatRecordDate(assignment.date)}</span>
                        {returned ? <span className="rounded bg-muted px-2 py-1 text-xs">{$ui('Returned')}: {formatRecordDate(returned.date)}</span>
                            : current ? <span className="rounded bg-emerald-500 px-2 py-1 text-xs text-white">{$ui('Current')}</span>
                                : <span className="rounded bg-muted px-2 py-1 text-xs text-muted-foreground">{$ui('Return not recorded')}</span>}
                    </div>
                    <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Info label="Employee Code" value={assignment.employeeCode} />
                        <Info label="Department" value={assignment.department} />
                        {returned && <Info label="Condition when returned" value={returned.condition} />}
                    </dl>
                    <div className="mt-4 border-t border-border">
                        <MovementAssetInfo asset={asset} branchName={branchName} snapshot={assignment.assetSnapshot} fallbackStatus="active" showStatus={false} />
                    </div>
                    {(assignment.remark || returned?.remark) && <section aria-label={$ui('Note')} className="mt-4">
                        <h4 className="mb-3 text-lg font-normal text-foreground">{$ui('Note')}</h4>
                        <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm sm:grid-cols-[max-content_minmax(0,1fr)]">
                        {assignment.remark && <>
                            <dt className="break-words font-normal text-muted-foreground">{$ui('Assignment remarks')}:</dt>
                            <dd className="min-w-0 whitespace-pre-wrap break-words text-foreground">{assignment.remark}</dd>
                        </>}
                        {returned?.remark && <>
                            <dt className="break-words font-normal text-muted-foreground">{$ui('Return remarks')}:</dt>
                            <dd className="min-w-0 whitespace-pre-wrap break-words text-foreground">{returned.remark}</dd>
                        </>}
                        </dl>
                    </section>}
                </li>)}
                {orderedReturns.filter((record) => visible(record.id)).map((record) => <li key={record.id} className="rounded-lg border border-border border-l-4 border-l-slate-300 p-4 text-sm">
                    <p className="font-medium">{record.employeeName} <span className="ml-2 font-normal text-muted-foreground">{$ui('Returned')}: {formatRecordDate(record.date)}</span></p>
                    <p className="mt-2 text-xs text-muted-foreground">{$ui('Assignment date not recorded')}</p>
                    {record.remark && <p className="mt-2 whitespace-pre-wrap break-words text-xs">{$ui('Remarks')}: {record.remark}</p>}
                </li>)}
                {pending && visible(pending.id) && <li className="rounded-lg border border-border border-l-4 border-l-sky-500 p-4">
                    <div className="flex flex-wrap items-center gap-3 text-sm"><h3 className="font-semibold">{pending.metadata?.employee_name || '—'}</h3>
                        <span className="text-muted-foreground">{$ui('Planned assignment')}: {formatRecordDate(pending.metadata?.effective_date || '')}</span>
                        <span className="rounded bg-sky-50 px-2 py-1 text-xs text-sky-700">{$ui('Pending')}</span>
                        {canManage && <button className="ml-auto text-xs text-destructive hover:underline" onClick={() => onAction('cancel', movement)}>{$ui('Cancel plan')}</button>}
                    </div>
                    <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Info label="Employee Code" value={pending.metadata?.employee_code} />
                        <Info label="Department" value={pending.metadata?.department} />
                        <Info label="Physical Location" value={pending.metadata?.site} />
                        <Info label="Recorded by" value={pending.actor_name} />
                    </dl>
                    {pending.metadata?.remark && <p className="mt-4 whitespace-pre-wrap break-words text-xs text-muted-foreground">{$ui('Remarks')}: {pending.metadata.remark}</p>}
                </li>}
                {visible('registered') && <li className="rounded-lg border border-border border-l-4 border-l-primary p-4">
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
                        snapshot={registration?.metadata}
                        fallbackStatus={registrationStatus} showStatus={false} />
                    <p className="mt-4 whitespace-pre-wrap break-words text-sm">
                        <span className="text-muted-foreground">{$ui('Remarks')}: </span>
                        {registration?.metadata?.remark || '—'}
                    </p>
                </li>}
            </ol>
        </section>
    </article>;
}
