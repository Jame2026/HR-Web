import { AssignmentAttachmentList } from "../assignments/AssignmentAttachmentsField";
import { AssetDetailPage } from "../shared/AssetDetailPage";
import { useUiText } from "@/hooks/useUiText";
import { useStorageImage } from "@/hooks/useStorageImage";
import { formatRecordDate } from "../assignments/assignmentRecords";
import { historyActionLabel, type AssetHistoryRow } from "./assetHistoryRows";
import { assetStatusConfig } from "../../assetStatuses";
import { formatAssetDate } from "../../assetDates";
import type { ITAsset } from "../../types";
import { personName } from "../../itUtils";
import "../../asset-ui.css";

const ACTION_TONE: Record<string, string> = {
    Assigned: "bg-primary/10 text-primary border-primary/20",
    Returned: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30",
    Created: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-400 dark:border-sky-500/30",
    "Record Deleted": "bg-destructive/10 text-destructive border-destructive/20",
    Deleted: "bg-destructive/10 text-destructive border-destructive/20",
};

type Field = [label: string, value: string | null | undefined];

function FieldSection({ title, fields }: { title: string; fields: Field[] }) {
    const $ui = useUiText();
    return (
        <section className="space-y-3">
            <h2 className="asset-detail-section-title uppercase text-primary">{$ui(title)}</h2>
            <dl className="space-y-2">
                {fields.map(([label, value]) => (
                    <div key={label} className="grid min-w-0 gap-x-5 gap-y-0.5 text-[13px] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                        <dt className="text-muted-foreground">{$ui(label)}</dt>
                        <dd className="min-w-0 whitespace-pre-wrap break-words">{value || "—"}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

export function AssetHistoryDetail({ row, asset, onClose }: { row: AssetHistoryRow; asset?: ITAsset; onClose: () => void }) {
    const $ui = useUiText();
    const photoUrl = useStorageImage(row.photoUrl);
    const model = row.model || row.name;
    const lifecycle = row.action === "Assigned" || row.action === "Returned";
    const currentHolder = asset?.employees ? personName(asset.employees) : asset ? $ui("Unassigned") : null;

    const activityFields: Field[] = [
        ["Activity", $ui(historyActionLabel(row.action))],
        ["History Date", formatRecordDate(row.date)],
        ["Effective Date", row.effectiveDate ? formatRecordDate(row.effectiveDate) : null],
        ["Performed By", row.actor],
        ["Recorded At", new Date(row.timestamp).toLocaleString('en-GB', { timeZone: 'Asia/Phnom_Penh' })],
        ...(row.transferFrom || row.transferTo ? [['From BU / Site', row.transferFrom], ['To BU / Site', row.transferTo]] as Field[] : []),
        ...(row.assignCondition ? [['Assign Condition', row.assignCondition] as Field] : []),
        ...(row.returnCondition ? [['Return Condition', row.returnCondition] as Field] : []),
    ];
    // Asset sections mirror the Register Asset form; values recorded on the event win over current asset data.
    const assetFields: Field[] = [
        ["Business Unit (BU)", row.businessUnit],
        ["Brand", row.brand],
        ["Asset Model", model],
        ["Serial Number", row.serialNumber],
        ["Use For", row.useFor],
        ["Specs", row.specs],
        ["Category", row.category],
        ["Type", row.categoryType],
        ["Asset Tag ID", row.tag],
        ["Physical Location / Branch", row.site],
        ["Condition", row.condition ? $ui(row.condition) : null],
        ["Condition Notes", row.conditionNotes],
        ["Current Status", asset ? $ui(assetStatusConfig(asset).label) : $ui("Asset no longer available")],
        ["Currently Assigned To", currentHolder],
        ["Accessory", row.accessory],
    ];
    const financialFields: Field[] = [
        ["Lifecycle Period", asset?.lifecycle_years == null ? null : `${asset.lifecycle_years} ${$ui("years")}`],
        ["Vendor / Supplier", asset?.vendor_supplier],
        ["Vendor Phone", asset?.vendor_phone],
        ["Vendor Telegram", asset?.vendor_telegram ? `@${asset.vendor_telegram}` : null],
        ["Asset Cost", asset?.price == null ? null : `${asset.price_currency || "USD"} ${Number(asset.price).toFixed(2)}`],
        ["Purchase Date", formatAssetDate(asset?.purchase_date)],
        ["Warranty Period", asset?.warranty_years == null ? null : `${asset.warranty_years} ${$ui("years")}`],
        ["Warranty From", formatAssetDate(asset?.warranty_from)],
        ["Warranty To", formatAssetDate(asset?.warranty_to)],
    ];
    const employeeFields: Field[] = [
        ["Employee Name", row.employee],
        ["Employee Code", row.employeeCode],
        ["Position", row.position],
        ["Department", row.department],
        ...(lifecycle
            ? ([
                  ["Assigned On", row.assignedDate ? formatRecordDate(row.assignedDate) : null],
                  ["Assigned For", row.assignFor ? $ui(row.assignFor) : null],
                  ["Return Due", row.toDateNever ? $ui("No end date") : row.toDate ? formatRecordDate(row.toDate) : null],
              ] satisfies Field[])
            : []),
    ];

    const summary = (
        <aside aria-label={$ui("Asset Summary")} className="w-full max-w-xs flex-none rounded-lg border border-border bg-card p-6 lg:w-64 xl:w-80">
            <div className="relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-lg border border-border bg-muted">
                {photoUrl ? (
                    <img src={photoUrl} alt={model} className="absolute inset-0 size-full object-contain" />
                ) : (
                    <i className="ri-image-line text-4xl text-muted-foreground" aria-hidden="true" />
                )}
            </div>
            {/* One row per field: label at the start, value at the end (same as the asset detail card). */}
            <dl className="mt-4 divide-y divide-border text-[13px]">
                <div className="flex items-center justify-between gap-3 pb-2">
                    <dt className="shrink-0 text-muted-foreground">{$ui("Activity")}</dt>
                    <dd>
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${ACTION_TONE[row.action] || "bg-muted text-foreground border-border"}`}>
                            {$ui(historyActionLabel(row.action))}
                        </span>
                    </dd>
                </div>
                {([
                    ["Asset Model", model],
                    ["Asset Tag ID", row.tag],
                    ...(row.employee ? [["Employee Name", row.employee]] : []),
                ] as Array<[string, string]>).map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-3 py-2 last:pb-0">
                        <dt className="shrink-0 text-muted-foreground">{$ui(label)}</dt>
                        <dd className="min-w-0 break-words text-right font-medium">{value || "—"}</dd>
                    </div>
                ))}
            </dl>
        </aside>
    );

    return (
        <AssetDetailPage title={$ui("Asset History Details")} onBack={onClose} summary={summary}>
            <FieldSection title="Activity" fields={activityFields} />
            <div className="border-t border-border pt-4">
                <FieldSection title="Asset Identification" fields={assetFields} />
            </div>
            <div className="border-t border-border pt-4">
                <FieldSection title="Current Financial & Lifecycle" fields={financialFields} />
            </div>
            {(row.employee || lifecycle) && (
                <div className="border-t border-border pt-4">
                    <FieldSection title="Employee Info" fields={employeeFields} />
                </div>
            )}
            {(row.attachments.length > 0 || row.assignAttachments.length > 0) && (
                <section className="space-y-4 border-t border-border pt-4">
                    <h2 className="asset-detail-section-title uppercase text-primary">{$ui('Attachments')}</h2>
                    {row.assignAttachments.length > 0 && <div className="space-y-2">
                        <h3 className="text-xs text-muted-foreground">{$ui('Assign Attachments')}</h3>
                        <AssignmentAttachmentList attachments={row.assignAttachments} />
                    </div>}
                    {row.attachments.length > 0 && <div className="space-y-2">
                        <h3 className="text-xs text-muted-foreground">{$ui(lifecycle ? row.action === 'Returned' ? 'Return Attachments' : 'Assign Attachments' : 'Activity Attachments')}</h3>
                        <AssignmentAttachmentList attachments={row.attachments} />
                    </div>}
                </section>
            )}
            <section className="space-y-3 border-t border-border pt-4">
                <h2 className="asset-detail-section-title uppercase text-primary">{$ui("Remark")}</h2>
                <p className="whitespace-pre-wrap break-words text-[13px]">{row.remark || "—"}</p>
                {row.description && row.description !== row.remark && (
                    <p className="whitespace-pre-wrap break-words text-[13px] text-muted-foreground">{row.description}</p>
                )}
            </section>
        </AssetDetailPage>
    );
}
