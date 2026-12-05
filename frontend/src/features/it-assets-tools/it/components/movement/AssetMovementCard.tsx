import { useUiText } from '@/hooks/useUiText';
import { AssetSummaryCard } from './AssetSummaryCard';
import { recordedAssetStatusConfig } from '../../assetStatuses';
import type { AssetHistoryEvent, AssetStatusDefinition } from '../../types';
import { formatRecordDate, personName } from '../assignments/assignmentRecords';
import type { AssetMovement } from './assetMovement';
import { ExpandableDetail, MovementAssetInfo } from './MovementAssetInfo';
import { AssetAttachmentLink } from '../shared/AssetAttachmentLink';

export type MovementAction = 'assign' | 'return' | 'plan' | 'cancel';

function Info({ label, value }: { label: string; value?: string | null }) {
    const $ui = useUiText();
    return <div className="flex min-w-0 flex-col"><dt className="order-2 mt-1 text-xs text-muted-foreground">{$ui(label)}</dt>
        <dd className="break-words text-sm text-foreground">{value || '—'}</dd></div>;
}

export function AssetMovementCard({ movement, branchName, canManage, onCancelPlan, onDeleteStatusChange, onEditStatusChange, statusDefinitions = [] }: {
    movement: AssetMovement; branchName?: string; canManage: boolean;
    statusDefinitions?: AssetStatusDefinition[];
    /** Cancels the pending 'next recipient' plan. */
    onCancelPlan: (movement: AssetMovement) => void;
    /** Deletes a Change Status record from the history (asset managers). */
    onDeleteStatusChange?: (eventId: string) => void;
    onEditStatusChange?: (event: AssetHistoryEvent) => void;
}) {
    const $ui = useUiText();
    const { asset, registration, cycles, pending, unmatchedReturns, statusChanges, activity, eventTimes } = movement;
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
    const current = cycles.find((cycle) => cycle.current);
    const orderedCycles = [...cycles].sort((a, b) => Number(b.current) - Number(a.current) || b.assignment.date.localeCompare(a.assignment.date));
    const orderedReturns = [...unmatchedReturns].sort((a, b) => b.date.localeCompare(a.date));
    // Holders, unmatched returns, status changes, a pending plan and the registration.
    const recordCount = orderedCycles.length + orderedReturns.length + statusChanges.length + activity.length + (pending ? 1 : 0) + 1;
    const registrationStatus = registration?.metadata?.asset_status ??
        (registration ? (registration.metadata?.employee_id ? 'active' : 'inventory') : asset.status);
    const registrationStatusStyle = recordedAssetStatusConfig(
        registrationStatus,
        registration ? registration.metadata?.asset_status_id : asset.asset_status_id,
        [...statusDefinitions, ...(asset.status_definition ? [asset.status_definition] : [])],
    );
    return <article className="min-w-0 space-y-6">
        <section aria-labelledby="movement-asset-info" className="rounded-lg border border-border bg-card p-4 sm:p-6">
            <h2 id="movement-asset-info" className="mb-4 !text-xs !font-bold uppercase tracking-wider text-primary">{$ui('ASSET INFO')}</h2>
            <AssetSummaryCard asset={asset} extraFields={[
                ['Business Unit (BU)', asset.branches?.name || branchName],
                ['Physical Location', asset.site],
            ]} footer={
                <p className="text-sm"><span className="text-muted-foreground">{$ui('Current holder')}: </span>
                    <span className="font-medium">{current?.assignment.employeeName || personName(asset.employees) || (asset.employee_id ? $ui('Unknown') : $ui('Unassigned'))}</span></p>
            } />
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
                    {/* Remarks section */}
                    {(assignment.remark || returned?.remark || assignment.verificationNotes || returned?.verificationNotes) && (
                        <section aria-label={$ui('Remarks')} className="mt-4 min-w-0">
                            <h4 className="mb-3 text-base font-semibold text-foreground">{$ui('Remarks')}</h4>
                            <div className="grid min-w-0 grid-cols-1 items-start gap-x-6 gap-y-2 lg:grid-cols-2">
                                <dl className="min-w-0 space-y-2 text-sm">
                                    {assignment.remark && <ExpandableDetail label="Assigned" value={assignment.remark} inline />}
                                    {returned?.remark && <ExpandableDetail label="Returned" value={returned.remark} inline />}
                                </dl>
                                {(assignment.verificationNotes || returned?.verificationNotes) && (
                                    <dl className="min-w-0 space-y-2 text-sm">
                                        {assignment.verificationNotes && <ExpandableDetail label="Assign Condition" value={assignment.verificationNotes} inline />}
                                        {returned?.verificationNotes && <ExpandableDetail label="Return Condition" value={returned.verificationNotes} inline />}
                                    </dl>
                                )}
                            </div>
                        </section>
                    )}
                    {/* Attachments section */}
                    {(!!assignment.assetSnapshot?.attachments?.length || !!returned?.assetSnapshot?.attachments?.length) && (
                        <section aria-label={$ui('Attachments')} className="mt-6">
                            <div className="grid grid-cols-[120px_1fr] gap-4 text-sm">
                                <span className="font-semibold text-muted-foreground">{$ui('Attachments')}</span>
                                <div className="space-y-3">
                                    {!!assignment.assetSnapshot?.attachments?.length && (
                                        <div>
                                            <p className="mb-2 text-xs font-medium text-muted-foreground">{$ui('Assigned')}:</p>
                                            <ul className="flex flex-wrap gap-2">
                                                {assignment.assetSnapshot.attachments.map((file: any, index: number) => (
                                                    <li key={`assign-${file.url}-${index}`}>
                                                        <AssetAttachmentLink href={file.url} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-primary hover:bg-muted">
                                                            <i className="ri-attachment-line" aria-hidden="true" />
                                                            <span className="break-all">{file.name}</span>
                                                            <i className="ri-external-link-line" aria-hidden="true" />
                                                        </AssetAttachmentLink>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                    {!!returned?.assetSnapshot?.attachments?.length && (
                                        <div>
                                            <p className="mb-2 text-xs font-medium text-muted-foreground">{$ui('Returned')}:</p>
                                            <ul className="flex flex-wrap gap-2">
                                                {returned.assetSnapshot.attachments.map((file: any, index: number) => (
                                                    <li key={`return-${file.url}-${index}`}>
                                                        <AssetAttachmentLink href={file.url} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-primary hover:bg-muted">
                                                            <i className="ri-attachment-line" aria-hidden="true" />
                                                            <span className="break-all">{file.name}</span>
                                                            <i className="ri-external-link-line" aria-hidden="true" />
                                                        </AssetAttachmentLink>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </section>
                    )}
                </li>)}
                {orderedReturns.map((record) => <li key={record.id} className="rounded-lg border border-border border-l-4 border-l-slate-300 p-4 text-sm">
                    <p className="font-medium">{record.employeeName} <span className="ml-2 font-normal text-muted-foreground">{$ui('Returned')}: {formatRecordDate(record.date)}</span></p>
                    <p className="mt-2 text-xs text-muted-foreground">{$ui('Assignment date not recorded')}</p>
                    {record.remark && <p className="mt-2 whitespace-pre-wrap break-words text-xs">{$ui('Remarks')}: {record.remark}</p>}
                    {record.verificationNotes && <dl className="mt-2"><ExpandableDetail label="Return Condition" value={record.verificationNotes} inline /></dl>}
                </li>)}
                {statusChanges.map((event) => {
                    const meta = event.metadata;
                    const from = [meta?.from_branch_name, meta?.from_site].filter(Boolean).join(' · ') || '—';
                    const to = [meta?.to_branch_name, meta?.to_site].filter(Boolean).join(' · ') || '—';
                    return <li key={event.id} className="rounded-lg border border-border border-l-4 border-l-amber-500 p-4">
                        <div className="flex flex-wrap items-center gap-3 border-b border-border pb-3 text-sm">
                            <h3 className="font-semibold">{$ui(meta?.status_type || 'Change Status')}</h3>
                            <span className="text-muted-foreground">{$ui('Effective Date')}: {formatRecordDate(meta?.effective_date || event.created_at)}</span>
                        </div>
                        {/* Same card as an assignment; BU and Physical Location show the values after the change. */}
                        <MovementAssetInfo asset={asset} branchName={branchName} fallbackStatus={asset.status} showStatus={false}
                            snapshot={{
                                ...meta,
                                ...(meta && Object.hasOwn(meta, 'to_branch_name') ? { asset_branch_name: meta.to_branch_name } : {}),
                                ...(meta && Object.hasOwn(meta, 'to_site') ? { site: meta.to_site } : {}),
                            }}
                            extraFields={[['Transfer', `${from} → ${to}`]]} />
                        {/* Remarks section - moved right after Accessory */}
                        {meta?.remark && (
                            <div className="mt-4 grid grid-cols-[120px_1fr] gap-4 text-sm">
                                <span className="font-semibold text-muted-foreground">{$ui('Remarks')}</span>
                                <p className="min-w-0 whitespace-pre-wrap break-words">{meta.remark}</p>
                            </div>
                        )}
                        {/* Attachments section with Edit/Delete buttons */}
                        {(!!meta?.attachments?.length || (canManage && (onDeleteStatusChange || onEditStatusChange))) && (
                            <section aria-label={$ui('Attachments')} className="mt-6">
                                <div className="grid grid-cols-[120px_1fr] gap-4 text-sm">
                                    <span className="font-semibold text-muted-foreground">{$ui('Attachments')}</span>
                                    <div className="flex items-start justify-between gap-4">
                                        {!!meta?.attachments?.length && (
                                            <ul className="flex flex-1 flex-wrap gap-2">
                                                {meta.attachments.map((file, index) => <li key={`${file.url}-${index}`}>
                                                    <AssetAttachmentLink href={file.url} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-primary hover:bg-muted">
                                                        <i className="ri-attachment-line" aria-hidden="true" />
                                                        <span className="break-all">{file.name}</span>
                                                        <i className="ri-external-link-line" aria-hidden="true" />
                                                    </AssetAttachmentLink>
                                                </li>)}
                                            </ul>
                                        )}
                                        {canManage && (onDeleteStatusChange || onEditStatusChange) && (
                                            <div className="ml-auto flex shrink-0 items-center gap-2">
                                                {onEditStatusChange && <button type="button" onClick={() => onEditStatusChange(event)} className="inline-flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-xs font-medium hover:bg-muted">
                                                    <i className="ri-edit-line" aria-hidden="true" />{$ui('Edit')}
                                                </button>}
                                                {onDeleteStatusChange && <button type="button" onClick={() => onDeleteStatusChange(event.id)}
                                                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-ring">
                                                    <i className="ri-delete-bin-line" aria-hidden="true" />{$ui('Delete')}
                                                </button>}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </section>
                        )}
                    </li>;
                })}
                {activity.map(event => <li key={event.id} className="rounded-lg border border-border border-l-4 border-l-slate-400 p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-semibold">{$ui(event.action)}</h3>
                        <span className="text-muted-foreground">{formatRecordDate(event.metadata?.effective_date || event.created_at)}</span>
                    </div>
                    {event.description && <p className="mt-2 whitespace-pre-wrap break-words">{event.description}</p>}
                    {event.action === 'Transfer Planned' && <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Info label="Employee Name" value={event.metadata?.employee_name} />
                        <Info label="Physical Location" value={event.metadata?.site} />
                    </dl>}
                    {['Updated', 'Maintenance', 'Status Change'].includes(event.action) && <MovementAssetInfo
                        asset={asset} branchName={branchName} snapshot={event.metadata}
                        fallbackStatus={event.metadata?.asset_status || asset.status} />}
                    {event.metadata?.remark && <dl className="mt-3"><ExpandableDetail label="Remarks" value={event.metadata.remark} /></dl>}
                </li>)}
                {pending && <li className="rounded-lg border border-border border-l-4 border-l-sky-500 p-4">
                    <div className="flex flex-wrap items-center gap-3 text-sm"><h3 className="font-semibold">{pending.metadata?.employee_name || '—'}</h3>
                        <span className="text-muted-foreground">{$ui('Planned assignment')}: {formatRecordDate(pending.metadata?.effective_date || '')}</span>
                        <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-normal text-sky-700 shadow-2xs">{$ui('Pending')}</span>
                        {canManage && <button className="ml-auto text-xs text-destructive hover:underline" onClick={() => onCancelPlan(movement)}>{$ui('Cancel plan')}</button>}
                    </div>
                    <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <Info label="Physical Location" value={pending.metadata?.site} />
                    </dl>
                    {pending.metadata?.remark && <p className="mt-4 whitespace-pre-wrap break-words text-xs text-muted-foreground">{$ui('Remarks')}: {pending.metadata.remark}</p>}
                </li>}
                <li className="rounded-lg border border-border border-l-4 border-l-primary p-4">
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold">{$ui('Registered')}</h3>
                            <span className="text-muted-foreground">{formatRecordDate(registration?.created_at || asset.created_at || '')}</span>
                            <span style={registrationStatusStyle.style} className={`rounded px-2 py-1 text-xs font-medium ${registrationStatusStyle.bg} ${registrationStatusStyle.text}`}>
                                {$ui(registrationStatusStyle.label)}
                            </span>
                        </div>
                    </div>
                    <MovementAssetInfo asset={asset} branchName={branchName}
                        snapshot={{ ...valuesAt(registration?.created_at), ...registration?.metadata }}
                        fallbackStatus={registrationStatus} showStatus={false} />
                    {/* Remarks section */}
                    {registration?.metadata?.remark && (
                        <div className="mt-4 grid grid-cols-[120px_1fr] gap-4 text-sm">
                            <span className="font-semibold text-muted-foreground">{$ui('Remarks')}</span>
                            <p className="whitespace-pre-wrap break-words">{registration.metadata.remark}</p>
                        </div>
                    )}
                    {/* Attachments section */}
                    {!!registration?.metadata?.attachments?.length && (
                        <section aria-label={$ui('Attachments')} className="mt-6">
                            <div className="grid grid-cols-[120px_1fr] gap-4 text-sm">
                                <span className="font-semibold text-muted-foreground">{$ui('Attachments')}</span>
                                <ul className="flex flex-wrap gap-2">
                                    {registration.metadata.attachments.map((file: any, index: number) => <li key={`${file.url}-${index}`}>
                                        <AssetAttachmentLink href={file.url} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-primary hover:bg-muted">
                                            <i className="ri-attachment-line" aria-hidden="true" />
                                            <span className="break-all">{file.name}</span>
                                            <i className="ri-external-link-line" aria-hidden="true" />
                                        </AssetAttachmentLink>
                                    </li>)}
                                </ul>
                            </div>
                        </section>
                    )}
                </li>
            </ol>
        </section>
    </article>;
}
