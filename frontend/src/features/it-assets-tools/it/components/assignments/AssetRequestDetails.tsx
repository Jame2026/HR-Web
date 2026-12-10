import { AssetAttachmentLink } from "../shared/AssetAttachmentLink";
import { AssetDetailPage } from "../shared/AssetDetailPage";
import { AssetRequestAction, AssetRequestStatus } from '../../assetRequestEnums';
import { useUiText } from '@/hooks/useUiText';
import { useStorageImage } from '@/hooks/useStorageImage';
import { formatAssetDate, formatAssetDateTime } from '../../assetDates';
import { actionLabel, statusLabel, type AssetWorkflowRequest } from './workflowTypes';
import '../../asset-ui.css';

type Field = [label: string, value: string | number | null | undefined];

const STATUS_TONE: Partial<Record<AssetRequestStatus, string>> = {
    [AssetRequestStatus.Approved]: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30',
    [AssetRequestStatus.Purchased]: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-400 dark:border-sky-500/30',
    [AssetRequestStatus.Received]: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30',
    [AssetRequestStatus.Completed]: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30',
    [AssetRequestStatus.InRepair]: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-400 dark:border-sky-500/30',
    [AssetRequestStatus.Rejected]: 'bg-destructive/10 text-destructive border-destructive/20',
    [AssetRequestStatus.Cancelled]: 'bg-muted text-muted-foreground border-border',
};

export function AssetRequestDetails({
    row,
    onClose,
    onAction,
}: {
    row: AssetWorkflowRequest;
    onClose: () => void;
    onAction?: (action: AssetRequestAction) => void;
}) {
    const $ui = useUiText();
    const details = row.asset_details;
    const photoUrl = useStorageImage(details?.photo_url);
    const repair = row.kind === 'repair';
    const model = row.asset_name || details?.branch_model || details?.name || row.category_name;
    const money = (currency: string | null | undefined, amount: number | null | undefined) =>
        amount == null ? null : `${currency || 'USD'} ${Number(amount).toFixed(2)}`;
    const sectionTitle = 'asset-detail-section-title uppercase text-primary';
    const statusTone = STATUS_TONE[row.status] || 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/30';

    // Label at the start, value at the end — same rows as the asset and history detail pages.
    const fieldList = (fields: Field[]) => (
        <dl className="space-y-2">
            {fields.map(([label, value]) => (
                <div key={label} className="grid min-w-0 gap-x-5 gap-y-0.5 text-[13px] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                    <dt className="text-muted-foreground">{$ui(label)}</dt>
                    <dd className="min-w-0 whitespace-pre-wrap break-words">{value === 0 ? '0' : value || '—'}</dd>
                </div>
            ))}
        </dl>
    );
    const section = (title: string, body: React.ReactNode, first = false) => (
        <section className={`space-y-3${first ? '' : ' border-t border-border pt-4'}`}>
            <h2 className={sectionTitle}>{$ui(title)}</h2>
            {body}
        </section>
    );

    const requestFields: Field[] = [
        ['Request Type', $ui(repair ? 'Repair' : 'Purchase')],
        ['Reason', row.reason],
        ['Specifications', row.specifications],
        ['Intended User / Department', row.requested_for],
        ...(!repair ? ([['Quantity', row.quantity]] as Field[]) : []),
        ['Required Date', formatAssetDate(row.required_date)],
        ['Requested By', row.created_by_name || row.employee_name],
        ...(repair
            ? ([
                  ['Repair Work / Parts Needed', row.repair_work],
                  ['Accessories Sent for Repair', row.repair_accessories],
              ] as Field[])
            : []),
    ];
    const assetFields: Field[] = [
        ['Asset Model', model],
        ['Category', row.category_name],
        ['Type', details?.type],
        ['Asset Tag ID', row.asset_tag || details?.asset_tag],
        ['Serial Number', row.asset_serial_number || details?.serial_number],
        ['Use For', details?.use_for],
        ['Physical Location / Branch', row.asset_location || details?.site],
        ['Condition', row.asset_condition || details?.condition ? $ui((row.asset_condition || details?.condition)!) : null],
        ['Assigned To', row.asset_holder],
        ['Accessory', row.asset_description || details?.description],
    ];
    const financialFields: Field[] = [
        ['Vendor / Supplier', row.vendor_supplier || details?.vendor_supplier],
        [repair ? 'Original Asset Cost' : 'Estimated Unit Cost', money(details?.price_currency || row.currency, details?.price ?? row.estimated_cost)],
        ['Actual Cost', money(row.currency, row.actual_cost)],
        ['Lifecycle Period', details?.lifecycle_years == null ? null : `${details.lifecycle_years} ${$ui('years')}`],
        ['Purchase Date', formatAssetDate(details?.purchase_date)],
        ['Warranty From', formatAssetDate(details?.warranty_from)],
        ['Warranty To', formatAssetDate(row.asset_warranty_to || details?.warranty_to)],
    ];
    const approvalFields: Field[] = [
        [
            'Approval Rule',
            `${row.approval_mode || 'AND'} · ${$ui(row.approval_mode === 'OR' ? 'Either approver may approve' : 'Both approvers must approve')}`,
        ],
        ['BU Approver', row.bu_name],
        ['Finance Approver', row.finance_name],
    ];

    const summary = (
        <aside aria-label={$ui('Request Summary')} className="w-full max-w-xs flex-none rounded-lg border border-border bg-card p-6 lg:w-64 xl:w-80">
            <div className="relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-lg border border-border bg-muted">
                {photoUrl ? (
                    <img src={photoUrl} alt={model} className="absolute inset-0 size-full object-contain" />
                ) : (
                    <i className={`${repair ? 'ri-tools-line' : 'ri-shopping-cart-2-line'} text-4xl text-muted-foreground`} aria-hidden="true" />
                )}
            </div>
            <dl className="mt-4 divide-y divide-border text-[13px]">
                <div className="pb-2">
                    {/* Label hidden visually (badge speaks for itself) but kept for screen readers. */}
                    <dt className="sr-only">{$ui('Status')}</dt>
                    <dd className="text-center">
                        <span className={`inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-center text-[11px] font-medium ${statusTone}`}>
                            {$ui(statusLabel(row.status))}
                        </span>
                    </dd>
                </div>
                {([
                    ['Request Type', $ui(repair ? 'Repair' : 'Purchase')],
                    ['Asset Model', model],
                    ['Category', row.category_name],
                    ...(!repair ? [['Quantity', String(row.quantity)]] : []),
                    ['Required Date', formatAssetDate(row.required_date)],
                ] as Array<[string, string]>).map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-3 py-2 last:pb-0">
                        <dt className="shrink-0 text-muted-foreground">{$ui(label)}</dt>
                        <dd className="min-w-0 break-words text-right font-medium">{value || '—'}</dd>
                    </div>
                ))}
            </dl>
        </aside>
    );

    const actions = onAction && !!row.actions?.length && (
        <div className="mr-auto flex flex-wrap gap-2">
            {row.actions.map((action) => (
                <button
                    key={action}
                    type="button"
                    onClick={() => onAction(action)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 ${action === AssetRequestAction.Approve ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90' : action === AssetRequestAction.Reject || action === AssetRequestAction.Cancel ? 'border-destructive/30 text-destructive hover:bg-destructive/5' : 'border-input text-primary hover:bg-primary/5'}`}
                >
                    {$ui(actionLabel(action))}
                </button>
            ))}
        </div>
    );

    return (
        <AssetDetailPage
            title={`${$ui('Request Details')} · ${model}`}
            onBack={onClose}
            actions={actions}
            summary={summary}
        >
            {section('Request Information', fieldList(requestFields), true)}
            {section('Asset Identification', fieldList(assetFields))}
            {section('Financial & Lifecycle', fieldList(financialFields))}
            {section('Approval', fieldList(approvalFields))}
            {section(
                'Attachment Info',
                row.attachments?.length ? (
                    <div className="space-y-1.5">
                        {row.attachments.map((item, index) => (
                            <div
                                key={`${item.url}-${index}`}
                                className="flex items-center justify-between rounded-lg border border-border bg-muted px-3 py-1.5 text-xs"
                            >
                                <div className="flex min-w-0 items-center gap-2">
                                    <i className="ri-file-text-line text-primary" aria-hidden="true" />
                                    <span className="truncate font-medium text-foreground" title={item.name}>{item.name}</span>
                                </div>
                                <AssetAttachmentLink
                                    href={item.url}
                                    aria-label={`${$ui('Open')}: ${item.name}`}
                                    className="shrink-0 text-muted-foreground hover:text-foreground"
                                >
                                    <i className="ri-external-link-line" aria-hidden="true" />
                                </AssetAttachmentLink>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-[13px] text-muted-foreground">{$ui('No attachments')}</p>
                ),
            )}
            {section(
                'Activity',
                row.history?.length ? (
                    <ol className="space-y-3">
                        {row.history.map((event, index) => (
                            <li key={index} className="border-l-2 border-primary/30 pl-3 text-[13px]">
                                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                    <p className="font-medium">
                                        {$ui(event.action.replace(/_/g, ' '))} · {event.actor_name}
                                    </p>
                                    <p className="text-xs text-muted-foreground">{formatAssetDateTime(event.at)}</p>
                                </div>
                                {event.remark && <p className="mt-0.5 whitespace-pre-wrap text-muted-foreground">{event.remark}</p>}
                            </li>
                        ))}
                    </ol>
                ) : (
                    <p className="text-[13px] text-muted-foreground">{$ui('No activity yet')}</p>
                ),
            )}
        </AssetDetailPage>
    );
}
