import { AssetExportMenu } from "../assets/AssetExportMenu";
import { exportAssetRows } from "../../exportUtils";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { memo, useState } from "react";
import type { AssetLocation, AssetConditionItem } from "../../types";
import type { SettingsTabType } from "./types";

interface InventorySettingsTableProps {
    items: (AssetLocation | AssetConditionItem)[];
    activeTab: SettingsTabType;
    canManage: boolean;
    onEdit: (item: AssetLocation | AssetConditionItem) => void;
    ready: boolean;
    saving: boolean;
    onDelete: (ids: string[]) => Promise<boolean>;
}

export const InventorySettingsTable = memo(function InventorySettingsTable({
    items,
    activeTab,
    canManage,
    ready,
    saving,
    onEdit,
    onDelete,
}: InventorySettingsTableProps) {
    const $ui = useAppUiText();
    const nameColumnTitle =
        activeTab === "locations" ? "Location Name" : activeTab === "conditions" ? "Condition Name" : "Name";

    const [selection, setSelection] = useState<string[]>([]);
    const visibleIds = items.map((item) => item.id);
    const selected = visibleIds.filter((id) => selection.includes(id));
    const allChecked = selected.length > 0 && selected.length === visibleIds.length;
    const disabled = !ready || saving;

    async function remove(ids: string[]) {
        if (await onDelete(ids)) setSelection((current) => current.filter((id) => !ids.includes(id)));
    }

    return (
        <div className="asset-table-panel overflow-x-auto bg-white border border-border rounded-sm shadow-none">
            {canManage && selected.length > 0 && (
                <button type="button" disabled={disabled} onClick={() => void remove(selected)}
                    className="my-2 rounded border border-destructive/30 px-3 py-2 text-sm text-destructive disabled:opacity-50">
                    {$ui("Delete Selected ({{value0}})", { value0: selected.length })}
                </button>
            )}
            <AssetExportMenu disabled={!ready || !items.length} onExport={(format) => exportAssetRows(
                (selected.length ? items.filter((item) => selected.includes(item.id)) : items)
                    .map((item) => ({ Name: item.name, Remark: item.remark, Status: item.status })),
                `asset_${activeTab}`, format,
            )} />
            <table className="w-full text-left text-xs border-collapse">
                <thead>
                    <tr className="border-b border-border bg-white text-[11px] font-medium text-foreground">
                        {canManage && <th scope="col" className="w-10 px-4">
                            <Checkbox aria-label={$ui("Select all on this page")} disabled={disabled || !items.length}
                                checked={allChecked || (selected.length ? "indeterminate" : false)}
                                onCheckedChange={() => setSelection(allChecked ? [] : visibleIds)} />
                        </th>}
                        <th className="px-4 py-3 w-16 text-foreground font-medium">{$ui("No.")}</th>
                        <th className="px-4 py-3 text-foreground font-medium">{$ui(nameColumnTitle)}</th>
                        <th className="px-4 py-3 text-foreground font-medium">{$ui("Remark")}</th>
                        <th className="px-4 py-3 w-28 text-foreground font-medium">{$ui("Status")}</th>
                        {canManage && (
                            <th className="px-4 py-3 w-20 text-right text-foreground font-medium">{$ui("Action")}</th>
                        )}
                    </tr>
                </thead>
                <tbody>
                    {items.length === 0 ? (
                        <tr>
                            <td
                                colSpan={canManage ? 6 : 4}
                                className="py-3 px-4 text-center bg-[#f4f6f9] border-t border-border text-xs font-medium text-foreground"
                            >
                                {$ui("No records found")}
                            </td>
                        </tr>
                    ) : (
                        items.map((item, index) => (
                            <tr key={item.id} className="border-b border-border hover:bg-accent transition-colors">
                                {canManage && <td className="px-4">
                                    <Checkbox aria-label={$ui("Select {{value0}}", { value0: item.name })} disabled={disabled}
                                        checked={selected.includes(item.id)}
                                        onCheckedChange={(checked) => setSelection((current) =>
                                            checked ? [...current, item.id] : current.filter((id) => id !== item.id),
                                        )} />
                                </td>}
                                <td className="px-4 py-3 text-foreground font-medium">{index + 1}</td>
                                <td className="px-4 py-3 text-foreground font-medium">{item.name}</td>
                                <td className="px-4 py-3 text-foreground">{item.remark || "—"}</td>
                                <td className="px-4 py-3">
                                    <span
                                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                                            item.status === "Active"
                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                : "bg-muted text-foreground border-border"
                                        }`}
                                    >
                                        {item.status}
                                    </span>
                                </td>
                                {canManage && (
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex items-center justify-end gap-1">
                                            <button
                                                type="button"
                                                disabled={disabled}
                                                onClick={() => onEdit(item)}
                                                className="p-1 text-muted-foreground hover:text-primary hover:bg-accent rounded transition-colors cursor-pointer"
                                                title={$ui("Edit")}
                                            >
                                                <i className="ri-edit-line text-xs" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={disabled}
                                                onClick={() => void remove([item.id])}
                                                className="p-1 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                                                title={$ui("Delete")}
                                            >
                                                <i className="ri-delete-bin-line text-xs" />
                                            </button>
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
    );
});
