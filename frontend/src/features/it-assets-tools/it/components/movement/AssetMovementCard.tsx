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
    const [selectedRecord, setSelectedRecord] = useState<string | null>(null);
    const records = [
        { id: 'registered', label: $ui('Registered'), date: registration?.created_at || asset.created_at || '' },
        ...cycles.map(({ assignment }) => ({ id: assignment.id, label: assignment.employeeName, date: assignment.date })),
        ...unmatchedReturns.map((record) => ({ id: record.id, label: `${record.employeeName} · ${$ui('Returned')}`, date: record.date })),
        ...(pending ? [{ id: pending.id, label: `${pending.metadata?.employee_name || '—'} · ${$ui('Pending')}`, date: pending.metadata?.effective_date || '' }] : []),
    ];
    const activeRecord = records.some((record) => record.id === selectedRecord) ? selectedRecord : null;
    const visible = (id: string) => activeRecord === null || activeRecord === id;
    const status = asset.employee_id ? 'Assigned' : ASSET_STATUS_CONFIG[asset.status]?.label || asset.status;
    const registrationStatus = registration?.metadata?.asset_status ??
        (registration ? (registration.metadata?.employee_id ? 'active' : 'inventory') : asset.status);
    const registrationStatusStyle = ASSET_STATUS_CONFIG[registrationStatus];
    const fields = [
        ['Business Unit (BU)', asset.branches?.name || branchName], ['Brand', asset.brand],
        ['Asset Model', asset.branch_model || asset.name], ['Serial Number', asset.serial_number],
        ['Use For', asset.use_for], ['Specs', asset.specs], ['Category', asset.category], ['Type', asset.type],
        ['Asset Tag ID', asset.asset_tag], ['Physical Location / Branch', asset.site],
        ['Condition', asset.condition], ['Status', $ui(status)], ['Accessory', asset.description],
    ];
    const button = 'inline-flex items-center gap-1.5 rounded border border-input bg-card px-3 py-2 text-sm font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring';
    const recordButton = 'rounded px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
    return <article className="min-w-0 space-y-6">
        <section aria-labelledby="movement-asset-info" className="rounded-2xl border border-border bg-card p-4 sm:p-6">
            <h2 id="movement-asset-info" className="mb-4 !text-xs !font-bold uppercase tracking-wider text-primary">{$ui('ASSET INFO')}</h2>
            <div className="flex flex-col items-start gap-6 pt-1 md:flex-row">
            <div className="flex w-full shrink-0 flex-col items-center text-center md:w-48 lg:w-60">
                <div className="flex size-32 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted sm:size-40">
                    {photo ? <img src={photo} alt="" className="size-full object-cover" /> : <i className="ri-computer-line text-5xl text-muted-foreground" aria-hidden="true" />}
                </div>
                <h3 className="mt-2 w-full break-words text-base font-semibold">{asset.branch_model || asset.name}</h3>
                <p className="mt-1 break-all text-xs text-muted-foreground">{asset.asset_tag || '—'}</p>
                <span className={`mt-2 rounded px-2.5 py-0.5 text-xs font-medium ${asset.employee_id ? 'bg-emerald-500 text-white' : 'bg-muted text-muted-foreground'}`}>{$ui(status)}</span>
            </div>
            <dl className="grid w-full min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
                {fields.map(([label, value]) => <Info key={label} label={label} value={value} />)}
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
        <section aria-labelledby="movement-record-info" className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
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
                    <p className="mt-4 whitespace-pre-wrap break-words border-t border-border pt-3 text-sm">
                        <span className="text-muted-foreground">{$ui('Remarks')}: </span>
                        {registration?.metadata?.remark || '—'}
                    </p>
                </li>}
                {cycles.filter(({ assignment }) => visible(assignment.id)).map(({ assignment, returned, current }) => <li key={assignment.id}
                    className={`rounded-lg border border-border border-l-4 p-4 ${current ? 'border-l-emerald-500' : 'border-l-slate-300'}`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                        <h3 className="font-semibold">{assignment.employeeName}</h3>
                        <span className="text-muted-foreground">{$ui('Assigned')}: {formatRecordDate(assignment.date)}</span>
                        <span className="rounded bg-primary/10 px-2 py-1 text-xs font-medium text-primary">{$ui('Assigned')}</span>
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
                    {assignment.remark && <p className="mt-4 whitespace-pre-wrap break-words text-xs text-muted-foreground">{$ui('Assignment remarks')}: <span className="text-foreground">{assignment.remark}</span></p>}
                    {returned?.remark && <p className="mt-2 whitespace-pre-wrap break-words text-xs text-muted-foreground">{$ui('Return remarks')}: {returned.remark}</p>}
                </li>)}
                {unmatchedReturns.filter((record) => visible(record.id)).map((record) => <li key={record.id} className="rounded-lg border border-border border-l-4 border-l-slate-300 p-4 text-sm">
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
                        <Info label="Physical Location / Branch" value={pending.metadata?.site} />
                        <Info label="Recorded by" value={pending.actor_name} />
                    </dl>
                    {pending.metadata?.remark && <p className="mt-4 whitespace-pre-wrap break-words text-xs text-muted-foreground">{$ui('Remarks')}: {pending.metadata.remark}</p>}
                </li>}
            </ol>
        </section>
    </article>;
}
