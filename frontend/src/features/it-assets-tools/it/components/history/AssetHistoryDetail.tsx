import { AssetDetailPage } from "../shared/AssetDetailPage";
import { useUiText } from "@/hooks/useUiText";
import { useStorageImage } from "@/hooks/useStorageImage";
import { formatRecordDate } from "../assignments/assignmentRecords";
import { historyActionLabel, type AssetHistoryRow } from "./assetHistoryRows";
import { ASSET_STATUS_CONFIG } from "../../constants";
import type { ITAsset } from "../../types";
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
    const photoUrl = useStorageImage(asset?.photo_url);
    const model = asset?.branch_model?.trim() || row.name;
    const lifecycle = row.action === "Assigned" || row.action === "Returned";
    const currentHolder = asset?.employees ? `${asset.employees.last_name} ${asset.employees.first_name}` : asset ? $ui("Unassigned") : null;
    const employeeLabel = row.employee && row.employeeCode ? `${row.employee} (${row.employeeCode})` : row.employee;

    const activityFields: Field[] = [
        ["Activity", $ui(historyActionLabel(row.action))],
        ["History Date", formatRecordDate(row.date)],
        ["Effective Date", row.effectiveDate ? formatRecordDate(row.effectiveDate) : null],
        ["Performed By", row.actor],
        ["Recorded At", new Date(row.timestamp).toLocaleString()],
    ];
    const assetFields: Field[] = [
        ["Asset Model", model],
        ["Brand", asset?.brand],
        ["Category", row.category],
        ["Category Type", row.categoryType],
        ["Asset Tag ID", row.tag],
        ["Serial Number", row.serialNumber],
        ["Condition", row.condition ? $ui(row.condition) : null],
        ["Physical Location / Branch", row.site],
        ["Business Unit (BU)", asset?.branches?.name],
        ["Use For", asset?.use_for],
    ];
    const employeeFields: Field[] = [
        ["Employee Name", employeeLabel],
        ["Department", row.department],
        ["Position", row.position],
        ...(lifecycle
            ? ([
                  ["Assigned On", row.assignedDate ? formatRecordDate(row.assignedDate) : null],
                  ["Assigned For", row.assignFor ? $ui(row.assignFor) : null],
                  ["Return Due", row.toDateNever ? $ui("No end date") : row.toDate ? formatRecordDate(row.toDate) : null],
              ] satisfies Field[])
            : []),
    ];
    const currentFields: Field[] = [
        ["Status", asset ? $ui(ASSET_STATUS_CONFIG[asset.status]?.label || asset.status) : $ui("Asset no longer available")],
        ["Assigned To", currentHolder],
        ["Department", asset?.employees?.department],
        ["Condition", asset?.condition ? $ui(asset.condition) : null],
        ["Physical Location / Branch", asset?.site],
    ];

    const summary = (
        <aside aria-label={$ui("Asset Summary")} className="w-full max-w-xs flex-none rounded-xl border border-border bg-card p-6 lg:w-64 xl:w-80">
            <div className="relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-lg border border-border bg-muted">
                {photoUrl ? (
                    <img src={photoUrl} alt={model} className="absolute inset-0 size-full object-contain" />
                ) : (
                    <i className="ri-image-line text-4xl text-muted-foreground" aria-hidden="true" />
                )}
            </div>
            <div className="mt-4 space-y-3 text-center">
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${ACTION_TONE[row.action] || "bg-muted text-foreground border-border"}`}>
                    {$ui(historyActionLabel(row.action))}
                </span>
                <div>
                    <p className="text-xs text-muted-foreground">{$ui("Asset Model")}</p>
                    <p className="mt-0.5 break-words text-sm font-medium">{model || "—"}</p>
                </div>
                <div>
                    <p className="text-xs text-muted-foreground">{$ui("Asset Tag ID")}</p>
                    <p className="mt-0.5 break-words text-sm font-medium">{row.tag || "—"}</p>
                </div>
                {row.employee && (
                    <div>
                        <p className="text-xs text-muted-foreground">{$ui("Employee Name")}</p>
                        <p className="mt-0.5 break-words text-sm font-medium">{row.employee}</p>
                    </div>
                )}
            </div>
        </aside>
    );

    return (
        <AssetDetailPage title={$ui("Asset History Details")} onBack={onClose} summary={summary}>
            <FieldSection title="Activity" fields={activityFields} />
            <div className="border-t border-border pt-4">
                <FieldSection title="Asset Information" fields={assetFields} />
            </div>
            {(row.employee || lifecycle) && (
                <div className="border-t border-border pt-4">
                    <FieldSection title={row.action === "Returned" ? "Returned By" : "Assigned Employee"} fields={employeeFields} />
                </div>
            )}
            <div className="border-t border-border pt-4">
                <FieldSection title="Current Status" fields={currentFields} />
            </div>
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
