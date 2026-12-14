import { useId } from "react";
import { AssignmentAttachmentList } from "../assignments/AssignmentAttachmentsField";
import { AssetDetailPage } from "../shared/AssetDetailPage";
import { useUiText } from "@/hooks/useUiText";
import { useStorageImage } from "@/hooks/useStorageImage";
import { formatRecordDate } from "../assignments/assignmentRecords";
import { historyActionLabel, type AssetHistoryComparison, type AssetHistoryRow } from "./assetHistoryRows";
import { assetStatusConfig } from "../../assetStatuses";
import { formatAssetDate, formatAssetDateTime } from "../../assetDates";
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

function HistoryComparison({ title, fields, current = false }: {
    title: string;
    fields: AssetHistoryComparison[];
    current?: boolean;
}) {
    const $ui = useUiText();
    const headingId = useId();
    const columns = [$ui("Old Value"), $ui(current ? "Current Value" : "New Value")];
    return (
        <section aria-labelledby={headingId} className="space-y-3 border-t border-border pt-4">
            <h2 id={headingId} className="asset-detail-section-title uppercase text-primary">{$ui(title)}</h2>
            <div className="overflow-hidden rounded-lg border border-border">
                <div aria-hidden="true" className="hidden grid-cols-2 divide-x divide-border bg-muted text-xs font-semibold sm:grid">
                    {columns.map((column) => <p key={column} className="px-4 py-3">{column}</p>)}
                </div>
                <div className="divide-y divide-border">
                    {fields.map(([label, oldValue, newValue]) => (
                        <dl key={label} className="grid divide-y divide-border text-[13px] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                            {[oldValue, newValue].map((value, index) => (
                                <div key={columns[index]} className="min-w-0 space-y-1 px-4 py-2.5">
                                    <dt className="text-xs text-muted-foreground">
                                        {$ui(label)}<span className="sr-only"> ({columns[index]})</span>
                                        <span aria-hidden="true" className="ml-2 sm:hidden">{columns[index]}</span>
                                    </dt>
                                    <dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                                        {value === undefined ? (
                                            <span className="text-muted-foreground">{$ui("Not recorded")}</span>
                                        ) : index === 0 && oldValue && newValue !== undefined && oldValue !== newValue ? (
                                            <del>{oldValue}</del>
                                        ) : value || "—"}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    ))}
                </div>
            </div>
        </section>
    );
}

function currentValues(fields: Field[]): AssetHistoryComparison[] {
    return fields.map(([label, value]) => [label, undefined, value ?? null]);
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
        ["Recorded At", formatAssetDateTime(row.timestamp)],
    ];
    const currentAssetFields: Field[] = [
        ["Current Status", asset ? $ui(assetStatusConfig(asset).label) : $ui("Asset no longer available")],
        ["Currently Assigned To", currentHolder],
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
    const employeeFields = row.employeeComparison.map(([label, oldValue, newValue]): AssetHistoryComparison => {
        const format = (value: typeof oldValue) => {
            if (!value) return value;
            if (label === "Assigned For" || value === "No end date") return $ui(value);
            if (label === "Assigned On" || label === "Return Due") return formatRecordDate(value.slice(0, 10));
            return value;
        };
        return [label, format(oldValue), format(newValue)];
    });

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
            <HistoryComparison title="Asset Identification" fields={row.comparison} />
            <HistoryComparison title="Current Asset Status" fields={currentValues(currentAssetFields)} current />
            <HistoryComparison title="Current Financial & Lifecycle" fields={currentValues(financialFields)} current />
            {(lifecycle || employeeFields.some(([, oldValue, newValue]) => oldValue || newValue)) && (
                <HistoryComparison title="Employee Info" fields={employeeFields} />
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
            <HistoryComparison title="Remark" fields={[row.remarkComparison]} />
            {row.description && row.description !== row.remark && (
                <p className="whitespace-pre-wrap break-words text-[13px] text-muted-foreground">{row.description}</p>
            )}
        </AssetDetailPage>
    );
}
