import { AssetAttachmentLink } from "../shared/AssetAttachmentLink";
import { useStorageImage } from "@/hooks/useStorageImage";
import { AssetDetailPage } from "../shared/AssetDetailPage";
import { useUiText } from '@/hooks/useUiText';
import type { ITAsset } from '../../types';
import { ASSET_STATUS_CONFIG } from '../../constants';
import { formatAssetDate } from '../../assetDates';
import '../../asset-ui.css';

export type AssetDetailsRecord = Pick<ITAsset, 'id' | 'name' | 'status'> &
    Partial<Omit<ITAsset, 'id' | 'name' | 'status' | 'employees'>> & {
        employees?: { first_name: string; last_name: string; department?: string | null; division?: string | null } | null;
        return_record?: {
            returned_at?: string | null;
            returned_by?: string | null;
            assigned_at?: string | null;
            remark?: string | null;
        } | null;
        assignment?: {
            assigned_by?: string | null;
            assigned_at?: string | null;
            assign_for?: string | null;
            to_date?: string | null;
            to_date_never?: boolean;
            remark?: string | null;
        } | null;
    };

function attachmentMeta(name: string, type?: string) {
    const ext = name.split('.').pop()?.toLowerCase() || '';
    if (type?.startsWith('image/') || /^(jpe?g|png|gif|webp|bmp|svg|heic)$/.test(ext))
        return { icon: 'ri-image-line', tone: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' };
    if (type === 'application/pdf' || ext === 'pdf')
        return { icon: 'ri-file-pdf-2-line', tone: 'bg-red-500/10 text-red-600 dark:text-red-400' };
    if (/^(docx?|odt|rtf)$/.test(ext))
        return { icon: 'ri-file-word-2-line', tone: 'bg-blue-500/10 text-blue-600 dark:text-blue-400' };
    if (/^(xlsx?|csv|ods)$/.test(ext))
        return { icon: 'ri-file-excel-2-line', tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' };
    if (/^(zip|rar|7z|tar|gz)$/.test(ext))
        return { icon: 'ri-file-zip-line', tone: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' };
    return { icon: 'ri-file-text-line', tone: 'bg-muted text-muted-foreground' };
}

function formatFileSize(size?: number) {
    if (!size) return null;
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function AssetDetails({ asset, onClose, personal = false, employee }: {
    asset: AssetDetailsRecord; onClose: () => void; personal?: boolean;
    employee?: { name: string; code?: string | null; position?: string | null; department?: string | null };
}) {
    const $ui = useUiText();
    const photoUrl = useStorageImage(asset.photo_url);
    const model = asset.branch_model?.trim() || asset.name;
    const cost = asset.price == null ? null : `${asset.price_currency || 'USD'} ${Number(asset.price).toFixed(2)}`;
    const join = (...values: (string | null | undefined)[]) => values.map((value) => value?.trim()).filter(Boolean).join(' · ');
    // Photo card summary: paired fields share a row; cost stays hidden in the personal view.
    const summaryFields = [
        ['Asset Model · Brand', join(model, asset.brand)],
        ['Serial Number', asset.serial_number],
        personal ? ['Use For', asset.use_for] : ['Asset Cost · Use For', join(cost, asset.use_for)],
    ];
    // Sections and field order mirror the Register Asset form.
    const identityFields = [
        ['Business Unit (BU)', asset.branches?.name],
        ['Brand', asset.brand],
        ['Asset Model', model],
        ['Serial Number', asset.serial_number],
        ['Use For', asset.use_for],
        ['Specs', asset.specs],
        ['Category', asset.category],
        ['Type', asset.type],
        ['Asset Tag ID', asset.asset_tag],
        ['Physical Location / Branch', asset.site],
        ['Condition', asset.condition ? $ui(asset.condition) : null],
        ['Status', $ui(asset.return_record ? 'Returned' : ASSET_STATUS_CONFIG[asset.status]?.label || asset.status)],
        [
            'Assigned To',
            asset.employees ? `${asset.employees.last_name} ${asset.employees.first_name}` : $ui(personal ? 'You' : 'Unassigned'),
        ],
        ...(employee ? [] : [
            ['Department', asset.employees?.department],
            ['Division', asset.employees?.division],
        ]),
        ['Accessory', asset.description],
    ];
    const purchaseFields = [
        ['Lifecycle Period', asset.lifecycle_years == null ? null : `${asset.lifecycle_years} ${$ui('years')}`],
        ['Vendor / Supplier', asset.vendor_supplier],
        [
            'Asset Cost',
            cost,
        ],
        ['Purchase Date', formatAssetDate(asset.purchase_date)],
        ['Warranty Period', asset.warranty_years == null ? null : `${asset.warranty_years} ${$ui('years')}`],
        ['Warranty From', formatAssetDate(asset.warranty_from)],
        ['Warranty To', formatAssetDate(asset.warranty_to)],
    ];
    const managementFields = ['Vendor / Supplier', 'Asset Cost', 'Lifecycle Period', 'Purchase Date'];
    const visible = (fields: (string | null | undefined)[][]) =>
        fields.filter(([label]) => (!personal || !managementFields.includes(label || '')) && (!employee || label !== 'Assigned To'));
    const fieldList = (fields: (string | null | undefined)[][]) => (
        <dl className="min-w-0 flex-1 space-y-2">
            {visible(fields).map(([label, value]) => (
                <div key={label} className="grid min-w-0 gap-x-5 gap-y-0.5 text-[13px] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                    <dt className="text-muted-foreground">{label && $ui(label)}</dt>
                    <dd className="min-w-0 whitespace-pre-wrap break-words">{value || '—'}</dd>
                </div>
            ))}
        </dl>
    );
    const sectionTitle = 'asset-detail-section-title uppercase text-primary';
    // Employee profile keeps the Register Asset sections even when the API withholds management data.
    const restricted = !!employee && personal;
    const restrictedNote = (
        <p className="flex items-start gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2 text-[12px] text-muted-foreground">
            <i className="ri-lock-line mt-px" aria-hidden="true" />
            {$ui('Only asset managers for this business unit can view these details.')}
        </p>
    );
    const assignment = asset.assignment;
    const assignmentFields = [
        ['Assigned On', formatAssetDate(assignment?.assigned_at)],
        ['Assigned By', assignment?.assigned_by],
        ['Assigned For', assignment?.assign_for ? $ui(assignment.assign_for) : null],
        ['Return Due', assignment?.to_date_never ? $ui('No end date') : formatAssetDate(assignment?.to_date)],
        ['Assignment Remark', assignment?.remark],
    ];
    const returnFields = [
        ['Assigned On', formatAssetDate(asset.return_record?.assigned_at)],
        ['Return Date', formatAssetDate(asset.return_record?.returned_at)],
        ['Returned By', asset.return_record?.returned_by],
        ['Remark', asset.return_record?.remark],
    ];
    const summary = (
        <aside aria-label={$ui('Asset Summary')} className="w-full max-w-xs flex-none rounded-xl border border-border bg-card p-6 lg:w-64 xl:w-80">
            <div className="relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-lg border border-border bg-muted">
                {photoUrl ? (
                    <img src={photoUrl} alt={model} className="absolute inset-0 size-full object-contain" />
                ) : (
                    <i className="ri-image-line text-4xl text-muted-foreground" aria-hidden="true" />
                )}
            </div>
            <dl className="mt-4 space-y-3 text-center">
                {summaryFields.map(([label, value]) => (
                    <div key={label}>
                        <dt className="sr-only">
                            {label!.split(' · ').map((part) => $ui(part)).join(' · ')}
                        </dt>
                        <dd className="mt-0.5 break-words text-sm font-medium">{value || '—'}</dd>
                    </div>
                ))}
            </dl>
        </aside>
    );

    // Inside the employee profile the page is already narrow, so the photo sits above the field rows instead of a side column.
    const inlinePhoto = employee ? (
        <div className="relative grid aspect-[4/3] w-full max-w-[200px] place-items-center overflow-hidden rounded-lg border border-border bg-muted">
            {photoUrl ? (
                <img src={photoUrl} alt={model} className="absolute inset-0 size-full object-contain" />
            ) : (
                <i className="ri-image-line text-3xl text-muted-foreground" aria-hidden="true" />
            )}
        </div>
    ) : null;

    return (
        <AssetDetailPage title={`${$ui('View Details')} · ${model}`} onBack={onClose} summary={employee ? null : summary}>
            <section className="space-y-3">
                <h2 className={sectionTitle}>{$ui('Asset Identification')}</h2>
                {inlinePhoto}
                {fieldList(identityFields)}
            </section>
            {visible(purchaseFields).length > 0 && (
                <section className="space-y-3 border-t border-border pt-4">
                    <h2 className={sectionTitle}>{$ui(personal && !employee ? 'Warranty' : 'Financial & Lifecycle')}</h2>
                    {restricted && restrictedNote}
                    {fieldList(purchaseFields)}
                </section>
            )}
            {employee && (
                <section className="space-y-3 border-t border-border pt-4">
                    <h2 className={sectionTitle}>{$ui('Employee Info')}</h2>
                    {fieldList([
                        ['Employee Name', employee.name],
                        ['Employee Code', employee.code],
                        ['Position', employee.position],
                        ['Department', employee.department],
                    ])}
                </section>
            )}
            {(assignment || (!asset.return_record && personal)) && (
                <section className="space-y-3 border-t border-border pt-4">
                    <h2 className={sectionTitle}>{$ui('Assignment Details')}</h2>
                    {fieldList(assignmentFields)}
                </section>
            )}
            {asset.return_record && (
                <section className="space-y-3 border-t border-border pt-4">
                    <h2 className={sectionTitle}>{$ui('Asset Returned')}</h2>
                    {fieldList(returnFields)}
                </section>
            )}
            {(!personal || restricted) && (
                <section className="space-y-3 border-t border-border pt-4">
                    <div className="flex items-center gap-2">
                        <h2 className={sectionTitle}>{$ui('Document / Attachment')}</h2>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {restricted ? '—' : asset.attachments?.length ?? 0}
                        </span>
                    </div>
                    {restricted ? restrictedNote : !asset.attachments?.length ? (
                        <p className="text-[13px] text-muted-foreground">{$ui('No attachments')}</p>
                    ) : (
                    <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                        {asset.attachments.map((item, index) => {
                            const meta = attachmentMeta(item.name, item.type);
                            const ext = item.name.includes('.') ? item.name.split('.').pop()?.toUpperCase() : null;
                            return (
                                <li key={`${item.url}-${index}`} className="min-w-0">
                                    <AssetAttachmentLink
                                        href={item.url}
                                        title={item.name}
                                        className="group flex min-w-0 items-center gap-3 rounded-lg border border-border bg-card p-2.5 transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                        <span className={`grid size-10 flex-none place-items-center rounded-md text-xl ${meta.tone}`} aria-hidden="true">
                                            <i className={meta.icon} />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-[13px] font-medium text-foreground group-hover:text-primary">
                                                {item.name}
                                            </span>
                                            <span className="block text-[11px] text-muted-foreground">
                                                {[ext, formatFileSize(item.size)].filter(Boolean).join(' · ') || $ui('File')}
                                            </span>
                                        </span>
                                        <i className="ri-external-link-line flex-none text-base text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                                    </AssetAttachmentLink>
                                </li>
                            );
                        })}
                    </ul>
                    )}
                </section>
            )}
        </AssetDetailPage>
    );
}
