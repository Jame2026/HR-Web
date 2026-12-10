import { AssetAttachmentLink } from "../shared/AssetAttachmentLink";
import { useStorageImage } from "@/hooks/useStorageImage";
import { AssetDetailPage } from "../shared/AssetDetailPage";
import { useUiText } from '@/hooks/useUiText';
import type { ITAsset } from '../../types';
import { assetStatusConfig } from '../../assetStatuses';
import { formatAssetDate } from '../../assetDates';
import { personName } from '../../itUtils';
import { useRef, useState } from 'react';
import { uploadFileToS3 } from '@/lib/s3-storage';
import { toast } from '@/components/Toast';
import { confirmAction } from '@/shared/components/ui/confirmation';
import '../../asset-ui.css';

type Attachment = NonNullable<ITAsset['attachments']>[number];

export type AssetDetailsRecord = Pick<ITAsset, 'id' | 'name' | 'status'> &
    Partial<Omit<ITAsset, 'id' | 'name' | 'status' | 'employees'>> & {
        employees?: { first_name: string; last_name: string; display_name?: string | null; department?: string | null; division?: string | null } | null;
        return_record?: {
            returned_at?: string | null;
            returned_by?: string | null;
            assigned_at?: string | null;
            assigned_branch_name?: string | null;
            assigned_site?: string | null;
            remark?: string | null;
            return_note?: string | null;
            assign_note?: string | null;
        } | null;
        assignment?: {
            assigned_by?: string | null;
            assigned_at?: string | null;
            assigned_branch_name?: string | null;
            assigned_site?: string | null;
            assign_for?: string | null;
            to_date?: string | null;
            to_date_never?: boolean;
            remark?: string | null;
            assign_note?: string | null;
        } | null;
    };

function formatFileSize(size?: number) {
    if (!size) return null;
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function AssetDetails({ asset, onClose, personal = false, employee, onAttachmentsChange }: {
    asset: AssetDetailsRecord; onClose: () => void; personal?: boolean;
    employee?: { name: string; code?: string | null; position?: string | null; department?: string | null };
    /** When set (asset managers), the attachment section allows uploading and removing files. */
    onAttachmentsChange?: (attachments: Attachment[]) => Promise<boolean>;
}) {
    const $ui = useUiText();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [attachmentBusy, setAttachmentBusy] = useState<'upload' | string | null>(null);
    const [dragging, setDragging] = useState(false);
    const attachments = asset.attachments ?? [];
    const uploadAttachments = async (files: File[]) => {
        if (!onAttachmentsChange || attachmentBusy) return;
        setAttachmentBusy('upload');
        const uploaded: Attachment[] = [];
        const failed: string[] = [];
        try {
            for (const file of files) {
                try {
                    uploaded.push(await uploadFileToS3(file, 'assets/inventory-documents', undefined, {
                        objectBaseName: asset.branch_model || asset.name,
                    }));
                } catch {
                    failed.push(file.name);
                }
            }
            if (uploaded.length && (await onAttachmentsChange([...attachments, ...uploaded])) && !failed.length)
                toast($ui('Uploaded'), $ui('Attachments'), 'success');
            if (failed.length) toast($ui('Failed to upload document'), failed.join(', '), 'error');
        } finally {
            setAttachmentBusy(null);
        }
    };
    const removeAttachment = async (item: Attachment) => {
        if (!onAttachmentsChange || attachmentBusy) return;
        if (!(await confirmAction($ui('Remove "{{name}}"?', { name: item.name })))) return;
        setAttachmentBusy(item.url);
        try {
            await onAttachmentsChange(attachments.filter((attachment) => attachment.url !== item.url));
        } finally {
            setAttachmentBusy(null);
        }
    };
    const photoUrl = useStorageImage(asset.photo_url);
    const model = asset.branch_model?.trim() || asset.name;
    const cost = asset.price == null ? null : `${asset.price_currency || 'USD'} ${Number(asset.price).toFixed(2)}`;
    // Photo card summary: one row per field, label at the start and value at the end; cost stays hidden in the personal view.
    const summaryFields = [
        ['Asset Model', model],
        ['Brand', asset.brand],
        ['Serial Number', asset.serial_number],
        ...(personal ? [] : [['Asset Cost', cost]]),
        ['Use For', asset.use_for],
    ];
    // Sections and field order mirror the Register Asset form.
    const identityFields = [
        [employee || asset.assignment ? 'Current BU' : 'Business Unit (BU)', asset.branches?.name],
        ['Brand', asset.brand],
        ['Asset Model', model],
        ['Serial Number', asset.serial_number],
        ['Use For', asset.use_for],
        ['Specs', asset.specs],
        ['Category', asset.category],
        ['Type', asset.type],
        ['Asset Tag ID', asset.asset_tag],
        [employee || asset.assignment ? 'Current Site' : 'Physical Location / Branch', asset.site],
        ['Condition', asset.condition ? $ui(asset.condition) : null],
        ['Condition Notes', asset.condition_notes],
        ['Status', $ui(asset.return_record ? 'Returned' : assetStatusConfig(asset).label)],
        [
            'Assigned To',
            asset.employees ? personName(asset.employees) : $ui(personal ? 'You' : 'Unassigned'),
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
        ['Vendor Phone', asset.vendor_phone],
        ['Vendor Telegram', asset.vendor_telegram ? `@${asset.vendor_telegram}` : null],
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
    const fieldList = (fields: (string | null | undefined)[][], twoColumn = false) => twoColumn ? (
        // Employee profile identification beside the photo: three columns (two on tablets), label above value.
        <dl className="grid min-w-0 flex-1 grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible(fields).map(([label, value]) => (
                <div key={label} className="min-w-0 text-[13px]">
                    <dt className="text-xs text-muted-foreground">{label && $ui(label)}</dt>
                    <dd className="mt-0.5 min-w-0 whitespace-pre-wrap break-words font-medium text-foreground">{value || '—'}</dd>
                </div>
            ))}
        </dl>
    ) : (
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
        ['Assigned BU', assignment?.assigned_branch_name],
        ['Assigned Site', assignment?.assigned_site],
        ['Assigned On', formatAssetDate(assignment?.assigned_at)],
        ['Assigned By', assignment?.assigned_by],
        ['Assigned For', assignment?.assign_for ? $ui(assignment.assign_for) : null],
        ['Return Due', assignment?.to_date_never ? $ui('No end date') : formatAssetDate(assignment?.to_date)],
        ['Assignment Remark', assignment?.remark],
        ['Assign Condition', assignment?.assign_note],
    ];
    const returnFields = [
        ['Assigned BU', asset.return_record?.assigned_branch_name],
        ['Assigned Site', asset.return_record?.assigned_site],
        ['Assigned On', formatAssetDate(asset.return_record?.assigned_at)],
        ['Return Date', formatAssetDate(asset.return_record?.returned_at)],
        ['Returned By', asset.return_record?.returned_by],
        ['Remark', asset.return_record?.remark],
        ['Assign Condition', asset.return_record?.assign_note],
        ['Return Condition', asset.return_record?.return_note],
    ];
    const summary = (
        <aside aria-label={$ui('Asset Summary')} className="w-full max-w-xs flex-none rounded-lg border border-border bg-card p-6 lg:w-64 xl:w-80">
            <div className="relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-lg border border-border bg-muted">
                {photoUrl ? (
                    <img src={photoUrl} alt={model} className="absolute inset-0 size-full object-contain" />
                ) : (
                    <i className="ri-image-line text-4xl text-muted-foreground" aria-hidden="true" />
                )}
            </div>
            <dl className="mt-4 divide-y divide-border text-[13px]">
                {summaryFields.map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0">
                        <dt className="shrink-0 text-muted-foreground">{$ui(label!)}</dt>
                        <dd className="min-w-0 break-words text-right font-medium">{value || '—'}</dd>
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
                {/* Employee profile: photo and fields share one row; they stack on phones. */}
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                    {inlinePhoto && <div className="shrink-0 sm:w-[200px]">{inlinePhoto}</div>}
                    {fieldList(identityFields, !!employee)}
                </div>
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
                <section className="space-y-4 border-t border-border pt-4">
                    <h2 className={sectionTitle}>{$ui('Attachment Info')}</h2>
                    {restricted ? restrictedNote : (
                        // Same layout as the employee profile Attachment Info section.
                        <div className="grid grid-cols-1 items-start gap-4 text-[13px] sm:grid-cols-12">
                            <span className="pt-2 font-medium text-foreground sm:col-span-2">{$ui('Attachment')}</span>
                            <div className="space-y-4 sm:col-span-10">
                                {onAttachmentsChange && (
                                    <div
                                        onDragOver={(event) => {
                                            event.preventDefault();
                                            setDragging(true);
                                        }}
                                        onDragLeave={() => setDragging(false)}
                                        onDrop={(event) => {
                                            event.preventDefault();
                                            setDragging(false);
                                            const files = Array.from(event.dataTransfer.files ?? []);
                                            if (files.length) void uploadAttachments(files);
                                        }}
                                        className={`flex items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-2 text-center transition-colors ${
                                            dragging ? 'border-primary bg-primary/5' : 'border-input bg-card hover:border-slate-400'
                                        }`}
                                    >
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            multiple
                                            className="hidden"
                                            aria-label={$ui('Attachment')}
                                            onChange={(event) => {
                                                const files = Array.from(event.currentTarget.files ?? []);
                                                event.currentTarget.value = '';
                                                if (files.length) void uploadAttachments(files);
                                            }}
                                        />
                                        <i
                                            className={`text-sm text-muted-foreground ${attachmentBusy === 'upload' ? 'ri-loader-4-line animate-spin' : 'ri-upload-cloud-2-line'}`}
                                            aria-hidden="true"
                                        />
                                        <span className="text-[13px] text-foreground">
                                            {$ui('Drop file here or')}{' '}
                                            <button
                                                type="button"
                                                disabled={!!attachmentBusy}
                                                onClick={() => fileInputRef.current?.click()}
                                                className="font-medium text-primary hover:underline disabled:opacity-50"
                                            >
                                                {attachmentBusy === 'upload' ? $ui('Uploading...') : $ui('Browse')}
                                            </button>
                                        </span>
                                    </div>
                                )}
                                {attachments.length > 0 ? (
                                    <ul className="space-y-2 pt-2">
                                        {attachments.map((item, index) => {
                                            const ext = item.name.includes('.') ? item.name.split('.').pop()?.toUpperCase() : null;
                                            return (
                                                <li key={`${item.url}-${index}`} className="flex items-center gap-3 py-1">
                                                    <AssetAttachmentLink
                                                        href={item.url}
                                                        title={item.name}
                                                        className="group flex min-w-0 flex-1 items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                    >
                                                    <span
                                                        aria-hidden="true"
                                                        className="flex h-7 w-6 shrink-0 items-center justify-center rounded-[2px] border border-slate-700 dark:border-input"
                                                    >
                                                        <span className="text-[7px] font-bold tracking-tighter text-foreground">
                                                            {(ext || 'FILE').slice(0, 4)}
                                                        </span>
                                                    </span>
                                                    <span className="min-w-0 flex-1">
                                                        <span
                                                            className="mb-1 block truncate text-[13px] font-medium text-foreground group-hover:text-primary"
                                                        >
                                                            {item.name}
                                                        </span>
                                                        <span className="block h-[3px] w-full rounded-full bg-[#5bb381]" />
                                                    </span>
                                                    <span className="ml-2 shrink-0 text-[13px] font-medium text-foreground">
                                                        {formatFileSize(item.size) || $ui('Attachment')}
                                                    </span>
                                                    </AssetAttachmentLink>
                                                    {onAttachmentsChange && (
                                                        <button
                                                            type="button"
                                                            disabled={!!attachmentBusy}
                                                            onClick={() => void removeAttachment(item)}
                                                            aria-label={`${$ui('Remove attachment')} ${item.name}`}
                                                            title={$ui('Remove attachment')}
                                                            className="ml-1 shrink-0 cursor-pointer px-1 text-xs font-bold text-foreground hover:text-rose-600 disabled:opacity-50 dark:text-slate-300 dark:hover:text-rose-400"
                                                        >
                                                            {attachmentBusy === item.url ? (
                                                                <i className="ri-loader-4-line animate-spin" aria-hidden="true" />
                                                            ) : (
                                                                'X'
                                                            )}
                                                        </button>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                ) : (
                                    !onAttachmentsChange && <p className="pt-2 text-muted-foreground">{$ui('No attachments')}</p>
                                )}
                            </div>
                        </div>
                    )}
                </section>
            )}
        </AssetDetailPage>
    );
}
