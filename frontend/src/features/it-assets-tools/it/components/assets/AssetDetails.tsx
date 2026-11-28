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

export function AssetDetails({ asset, onClose, personal = false, employee }: {
    asset: AssetDetailsRecord; onClose: () => void; personal?: boolean;
    employee?: { name: string; code?: string | null; position?: string | null; department?: string | null };
}) {
    const $ui = useUiText();
    const photoUrl = useStorageImage(asset.photo_url);
    const model = asset.branch_model?.trim() || asset.name;
    const summaryFields = [
        ['Brand', asset.brand],
        ['Asset Model', model],
    ];
    const fields = [
        ['Category', asset.category],
        ['Type', asset.type],
        ['Asset Tag ID', asset.asset_tag],
        ['Serial Number', asset.serial_number],
        ['Business Unit (BU)', asset.branches?.name],
        ['Department', asset.employees?.department],
        ['Division', asset.employees?.division],
        ['Physical Location / Branch', asset.site],
        [
            'Assigned To',
            asset.employees ? `${asset.employees.last_name} ${asset.employees.first_name}` : $ui(personal ? 'You' : 'Unassigned'),
        ],
        ['Status', $ui(asset.return_record ? 'Returned' : ASSET_STATUS_CONFIG[asset.status]?.label || asset.status)],
        ['Condition', asset.condition ? $ui(asset.condition) : null],
        ['Use For', asset.use_for],
        ['Vendor / Supplier', asset.vendor_supplier],
        [
            'Asset Cost',
            asset.price == null ? null : `${asset.price_currency || 'USD'} ${Number(asset.price).toFixed(2)}`,
        ],
        ['Lifecycle Period', asset.lifecycle_years == null ? null : `${asset.lifecycle_years} ${$ui('years')}`],
        ['Purchase Date', formatAssetDate(asset.purchase_date)],
        ['Warranty Year', asset.warranty_years == null ? null : String(asset.warranty_years)],
        ['Warranty From', formatAssetDate(asset.warranty_from)],
        ['Warranty To', formatAssetDate(asset.warranty_to)],
        ['Accessory', asset.description],
        ['Specs', asset.specs],
    ];
    const managementFields = ['Vendor / Supplier', 'Asset Cost', 'Lifecycle Period', 'Purchase Date'];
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
                        <dt className="text-xs text-muted-foreground">{$ui(label)}</dt>
                        <dd className="mt-0.5 break-words text-sm font-medium">{value || '—'}</dd>
                    </div>
                ))}
            </dl>
        </aside>
    );

    return (
        <AssetDetailPage title={`${$ui('View Details')} · ${model}`} onBack={onClose} summary={summary}>
            <section className="space-y-3">
                <h2 className="text-[13px] font-bold uppercase tracking-wider text-primary">{$ui('Asset Information')}</h2>
                <dl className="space-y-2">
                    {fields.filter(([label]) => (!personal || !managementFields.includes(label)) && (!employee || label !== 'Assigned To')).map(([label, value]) => (
                        <div key={label} className="grid min-w-0 gap-x-5 gap-y-0.5 text-[13px] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                            <dt className="text-muted-foreground">{label && $ui(label)}</dt>
                            <dd className="min-w-0 whitespace-pre-wrap break-words">{value || '—'}</dd>
                        </div>
                    ))}
                </dl>
            </section>
            {employee && (
                <section className="space-y-3 border-t border-border pt-4">
                    <h3 className="text-sm font-medium">{$ui('Employee Info')}</h3>
                    <dl className="grid gap-3 sm:grid-cols-2">
                        {[
                            ['Employee Name', employee.name],
                            ['Employee Code', employee.code],
                            ['Position', employee.position],
                            ['Department', employee.department],
                        ].map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-xs text-muted-foreground">{$ui(label || '')}</dt>
                                <dd className="mt-1 text-sm">{value || '—'}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            )}
            {(assignment || (!asset.return_record && personal)) && (
                <section className="space-y-3 border-t border-border pt-4">
                    <h3 className="text-sm font-medium">{$ui('Assignment Details')}</h3>
                    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                        {assignmentFields.map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-xs text-muted-foreground">{$ui(label)}</dt>
                                <dd className="mt-1 whitespace-pre-wrap break-words text-sm">{value || '—'}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            )}
            {asset.return_record && (
                <section className="space-y-3 border-t border-border pt-4">
                    <h3 className="text-sm font-medium">{$ui('Asset Returned')}</h3>
                    <dl className="grid gap-3 sm:grid-cols-2">
                        {returnFields.map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-xs text-muted-foreground">{$ui(label || '')}</dt>
                                <dd className="mt-1 whitespace-pre-wrap break-words text-sm">{value || '—'}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            )}
            {!personal && !!asset.attachments?.length && (
                <section className="space-y-2 border-t border-border pt-4">
                    <h3 className="text-sm font-medium">{$ui('Attachments')}</h3>
                    {asset.attachments.map((item, index) => (
                        <AssetAttachmentLink
                            key={`${item.url}-${index}`}
                            href={item.url}
                            className="block break-words text-sm text-primary underline"
                        >
                            {item.name}
                        </AssetAttachmentLink>
                    ))}
                </section>
            )}
        </AssetDetailPage>
    );
}
