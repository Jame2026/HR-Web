import { useUiText } from '@/hooks/useUiText';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import type { CategoryCardWithMetrics } from './tab/AssetCategoryCardItem';

export function AssetCategoryDetailsModal({
    category,
    onClose,
}: {
    category: CategoryCardWithMetrics;
    onClose: () => void;
}) {
    const $ui = useUiText();
    const fields = [
        ['Name', category.name],
        ['Category Type', category.subType],
        ['Status', $ui(category.status || 'Active')],
        ['Tag', category.tag],
    ];
    const features = [
        ['Manage Quantity', category.manageQuantity],
        ['Allow Request', category.allowRequest],
        ['Track Serial Number', category.trackSerialNumber],
        ['Track Warranty', category.trackWarranty],
        ['Track Tagging', category.trackTagging],
    ] as const;
    const metrics = [
        ['Total', category.metrics.total],
        ['Assigned', category.metrics.assigned],
        ['Issue', category.metrics.issue],
        ['Available', category.metrics.available],
    ] as const;

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent
                data-asset-dialog=""
                aria-describedby={undefined}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    document.getElementById(`asset-category-menu-${category.id}`)?.focus();
                }}
            >
                <div className="asset-dialog-header">
                    <DialogTitle className="asset-dialog-title">{$ui('Category Details')}</DialogTitle>
                </div>
                <div className="asset-dialog-body space-y-5">
                    {category.imageUrl && (
                        <img
                            src={category.imageUrl}
                            alt={category.name}
                            className="h-32 w-32 rounded-lg border border-border object-cover"
                        />
                    )}
                    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {fields.map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-xs text-muted-foreground">{$ui(label)}</dt>
                                <dd className="mt-1 whitespace-pre-wrap break-words text-sm">{value || '—'}</dd>
                            </div>
                        ))}
                    </dl>
                    <section aria-label={$ui('Features')} className="border-t border-border pt-4">
                        <h3 className="mb-3 text-xs font-medium">{$ui('Features')}</h3>
                        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {features.map(([label, value]) => (
                                <div key={label} className="flex items-start justify-between gap-3 text-sm">
                                    <dt className="text-muted-foreground">{$ui(label)}</dt>
                                    <dd className="font-medium">
                                        {$ui((value ?? category.trackingBadges?.includes(label)) ? 'Yes' : 'No')}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                    <dl className="grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4">
                        {metrics.map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-xs text-muted-foreground">{$ui(label)}</dt>
                                <dd className="mt-1 text-lg font-medium tabular-nums">{value}</dd>
                            </div>
                        ))}
                    </dl>
                    {!!category.serialNumbersList?.length && (
                        <section className="border-t border-border pt-4">
                            <h3 className="text-xs text-muted-foreground">{$ui('Batch S/N:')}</h3>
                            <p className="mt-2 whitespace-pre-wrap break-words font-mono text-sm">
                                {category.serialNumbersList.join('\n')}
                            </p>
                        </section>
                    )}
                    <section className="border-t border-border pt-4">
                        <h3 className="mb-2 text-xs font-medium">{$ui('Attachments')}</h3>
                        {category.attachments?.length ? (
                            <ul className="space-y-2">
                                {category.attachments.map((attachment, index) => (
                                    <li key={`${attachment.url}-${index}`}>
                                        <a
                                            href={attachment.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex max-w-full items-start gap-2 text-sm text-primary hover:underline"
                                        >
                                            <i className="ri-file-text-line shrink-0" aria-hidden="true" />
                                            <span className="break-all">{attachment.name}</span>
                                            <i className="ri-external-link-line shrink-0" aria-hidden="true" />
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-sm text-muted-foreground">{$ui('No attachments')}</p>
                        )}
                    </section>
                </div>
                <div className="asset-dialog-footer">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded border border-input bg-white px-4 py-2 text-xs"
                    >
                        {$ui('Close')}
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
