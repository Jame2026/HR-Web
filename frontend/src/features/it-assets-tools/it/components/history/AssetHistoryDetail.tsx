import { useUiText } from "@/hooks/useUiText";
import { Dialog, DialogContent, DialogTitle } from "@/shared/components/ui/dialog";
import { formatRecordDate } from "../assignments/assignmentRecords";
import { historyActionLabel, type AssetHistoryRow } from "./assetHistoryRows";

export function AssetHistoryDetail({ row, onClose }: { row: AssetHistoryRow; onClose: () => void }) {
    const $ui = useUiText();
    const fields = [
        ["History Date", formatRecordDate(row.date)],
        ["Effective Date", formatRecordDate(row.effectiveDate)],
        ["Activity", $ui(historyActionLabel(row.action))],
        ["Category", row.category],
        ["Category Type", row.categoryType],
        ["Asset Name", row.name],
        ["Tag", row.tag],
        ["Serial Number", row.serialNumber],
        ["Condition", row.condition],
        ["Site", row.site],
        ["Employee Name", row.employee],
        ["Performed By", row.actor],
        ["Recorded At", new Date(row.timestamp).toLocaleString()],
    ];
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent data-asset-dialog="" aria-describedby={undefined}>
                <div className="asset-dialog-header">
                    <DialogTitle className="asset-dialog-title">{$ui("Asset History Details")}</DialogTitle>
                </div>
                <div className="asset-dialog-body space-y-4">
                    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {fields.map(([label, value]) => (
                            <div key={label}>
                                <dt className="text-xs text-muted-foreground">{$ui(label)}</dt>
                                <dd className="mt-1 break-words text-sm">{value || "—"}</dd>
                            </div>
                        ))}
                    </dl>
                    <div className="border-t border-border pt-4">
                        <h3 className="text-xs text-muted-foreground">{$ui("Remark")}</h3>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm">{row.remark || "—"}</p>
                    </div>
                    {row.description && row.description !== row.remark && (
                        <div>
                            <h3 className="text-xs text-muted-foreground">{$ui("Details")}</h3>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{row.description}</p>
                        </div>
                    )}
                </div>
                <div className="asset-dialog-footer">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded border border-input bg-white px-4 py-2 text-xs"
                    >
                        {$ui("Close")}
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
