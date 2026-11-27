import { AssetRequestAction } from '../../assetRequestEnums';
import { useUiText } from '@/hooks/useUiText';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import { actionLabel, type AssetWorkflowRequest } from './workflowTypes';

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
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent
                data-asset-dialog=""
                className="asset-inventory-dialog asset-request-details-dialog"
                aria-describedby={undefined}
            >
                <div className="asset-dialog-header">
                    <DialogTitle className="asset-dialog-title">
                        {$ui('Request Details')} · {row.asset_name || row.category_name}
                    </DialogTitle>
                </div>
                <div className="asset-dialog-body space-y-4 text-sm text-foreground">
                    <p className="whitespace-pre-wrap">{row.reason}</p>
                    <dl className="grid gap-4 sm:grid-cols-2">
                        {[
                            ['Specifications', row.specifications],
                            ['Intended User / Department', row.requested_for],
                            ['Vendor / Supplier', row.vendor_supplier],
                            ['Asset Tag ID', row.asset_tag || row.asset_details?.asset_tag],
                            ['Serial Number', row.asset_serial_number || row.asset_details?.serial_number],
                            ['Assigned To', row.asset_holder],
                            ['Condition', row.asset_condition || row.asset_details?.condition],
                            ['Physical Location / Branch', row.asset_location || row.asset_details?.site],
                            ['Asset Description / Accessories', row.asset_description],
                            ['Warranty To', row.asset_warranty_to || row.asset_details?.warranty_to],
                            ['Type', row.asset_details?.type],
                            ['Use For', row.asset_details?.use_for],
                            [
                                'Lifecycle Period',
                                row.asset_details?.lifecycle_years == null
                                    ? null
                                    : String(row.asset_details.lifecycle_years),
                            ],
                            ['Warranty From', row.asset_details?.warranty_from],
                            ['Purchase Date', row.asset_details?.purchase_date],
                            [
                                row.kind === 'repair' ? 'Original Asset Cost' : 'Estimated Unit Cost',
                                row.asset_details?.price == null
                                    ? null
                                    : `${row.asset_details.price_currency || ''} ${row.asset_details.price}`,
                            ],
                            ['Repair Work / Parts Needed', row.repair_work],
                            ['Accessories Sent for Repair', row.repair_accessories],
                        ]
                            .filter(([, value]) => value)
                            .map(([label, value]) => (
                                <div key={label}>
                                    <dt className="font-medium">{$ui(label)}</dt>
                                    <dd className="whitespace-pre-wrap break-words">{value}</dd>
                                </div>
                            ))}
                    </dl>
                    <p>
                        {$ui('Approval rule')}: {row.approval_mode || 'AND'} ·{' '}
                        {$ui(
                            row.approval_mode === 'OR' ? 'Either approver may approve' : 'Both approvers must approve',
                        )}
                    </p>
                    <p>
                        {$ui('BU Approver')}: {row.bu_name || '—'} · {$ui('Finance Approver')}:{' '}
                        {row.finance_name || '—'}
                    </p>
                    <p>
                        {$ui('Required Date')}: {row.required_date || '—'}
                    </p>
                    {row.actual_cost !== undefined && (
                        <p>
                            {$ui('Actual Cost')}: {row.currency} {row.actual_cost}
                        </p>
                    )}
                    {row.attachments?.map((item, index) => (
                        <a
                            key={index}
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-primary underline"
                        >
                            {item.name}
                        </a>
                    ))}
                    <ol className="space-y-2">
                        {row.history?.map((event, index) => (
                            <li key={index} className="border-l-2 border-primary/30 pl-3">
                                <p className="font-medium">
                                    {$ui(event.action.replace(/_/g, ' '))} · {event.actor_name}
                                </p>
                                <p className="text-xs text-muted-foreground">{new Date(event.at).toLocaleString()}</p>
                                <p className="whitespace-pre-wrap">{event.remark}</p>
                            </li>
                        ))}
                    </ol>
                </div>
                <div className="asset-dialog-footer flex-wrap items-center">
                    {onAction && !!row.actions?.length && (
                        <div className="mr-auto flex flex-wrap gap-2">
                            {row.actions.map((action) => (
                                <button
                                    key={action}
                                    type="button"
                                    onClick={() => onAction(action)}
                                    className={`inline-flex items-center gap-1.5 rounded border px-4 py-2 ${action === AssetRequestAction.Approve ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90' : action === AssetRequestAction.Reject || action === AssetRequestAction.Cancel ? 'border-destructive/30 text-destructive hover:bg-destructive/5' : 'border-input text-primary hover:bg-primary/5'}`}
                                >
                                    {$ui(actionLabel(action))}
                                </button>
                            ))}
                        </div>
                    )}
                    <button type="button" onClick={onClose} className="rounded border border-input">
                        {$ui('Close')}
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
