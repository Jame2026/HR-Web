import { useUiText } from '@/hooks/useUiText';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import type { ITAsset } from '../../types';
import { ASSET_STATUS_CONFIG } from '../../constants';
import { formatAssetDate } from '../../assetDates';

export function AssetDetails({ asset, onClose }: { asset: ITAsset; onClose: () => void }) {
    const $ui = useUiText();
    const fields = [
        ['Asset Name', asset.name],
        ['Category', asset.category],
        ['Type', asset.type],
        ['Asset Tag ID', asset.asset_tag],
        ['Serial Number', asset.serial_number],
        ['Business Unit (BU)', asset.branches?.name],
        ['Physical Location / Branch', asset.site],
        [
            'Assigned To',
            asset.employees ? `${asset.employees.last_name} ${asset.employees.first_name}` : $ui('Unassigned'),
        ],
        ['Status', $ui(ASSET_STATUS_CONFIG[asset.status]?.label || asset.status)],
        ['Condition', asset.condition],
        ['Use For', asset.use_for],
        ['Vendor / Supplier', asset.vendor_supplier],
        [
            'Asset Cost',
            asset.price == null ? null : `${asset.price_currency || 'USD'} ${Number(asset.price).toFixed(2)}`,
        ],
        ['Lifecycle Period', asset.lifecycle_years == null ? null : `${asset.lifecycle_years} ${$ui('years')}`],
        ['Purchase Date', formatAssetDate(asset.purchase_date)],
        ['Warranty From', formatAssetDate(asset.warranty_from)],
        ['Warranty To', formatAssetDate(asset.warranty_to)],
        ['Remark', asset.description],
    ];
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent data-asset-dialog="" className="asset-inventory-dialog" aria-describedby={undefined}>
                <div className="asset-dialog-header">
                    <DialogTitle className="asset-dialog-title">
                        {$ui('View Details')} · {asset.name}
                    </DialogTitle>
                </div>
                <div className="asset-dialog-body space-y-5">
                    {asset.photo_url && (
                        <img
                            src={asset.photo_url}
                            alt={asset.name}
                            className="h-32 w-32 rounded-lg border border-border object-cover"
                        />
                    )}
                    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                        {fields.map(([label, value]) => (
                            <div key={label} className="min-w-0">
                                <dt className="text-xs text-muted-foreground">{$ui(label)}</dt>
                                <dd className="mt-1 whitespace-pre-wrap break-words text-sm">{value || '—'}</dd>
                            </div>
                        ))}
                    </dl>
                    {!!asset.attachments?.length && (
                        <section className="space-y-2 border-t border-border pt-4">
                            <h3 className="text-sm font-medium">{$ui('Attachments')}</h3>
                            {asset.attachments.map((item, index) => (
                                <a
                                    key={`${item.url}-${index}`}
                                    href={item.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block break-words text-sm text-primary underline"
                                >
                                    {item.name}
                                </a>
                            ))}
                        </section>
                    )}
                </div>
                <div className="asset-dialog-footer">
                    <button type="button" onClick={onClose} className="rounded border border-input">
                        {$ui('Close')}
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
