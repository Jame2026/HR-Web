import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AssetLocation, AssetConditionItem } from "../../types";
import type { SettingsTabType } from "./types";

interface InventorySettingsTableProps {
    items: (AssetLocation | AssetConditionItem)[];
    activeTab: SettingsTabType;
    canManage: boolean;
    onEdit: (item: AssetLocation | AssetConditionItem) => void;
    onDelete: (id: string) => void;
}

export const InventorySettingsTable = memo(function InventorySettingsTable({
    items,
    activeTab,
    canManage,
    onEdit,
    onDelete,
}: InventorySettingsTableProps) {
    const $ui = useAppUiText();
    const nameColumnTitle =
        activeTab === "locations" ? "Location Name" : activeTab === "purposes" ? "Name" : "Condition Name";

    return (
        <div className="asset-table-panel overflow-x-auto bg-white border border-border rounded-sm shadow-none">
            <table className="w-full text-left text-xs border-collapse">
                <thead>
                    <tr className="border-b border-border bg-white text-[11px] font-medium text-foreground">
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
                                colSpan={canManage ? 5 : 4}
                                className="py-3 px-4 text-center bg-[#f4f6f9] border-t border-border text-xs font-medium text-foreground"
                            >
                                {$ui("No records found")}
                            </td>
                        </tr>
                    ) : (
                        items.map((item, index) => (
                            <tr key={item.id} className="border-b border-border hover:bg-accent transition-colors">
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
                                                onClick={() => onEdit(item)}
                                                className="p-1 text-muted-foreground hover:text-primary hover:bg-accent rounded transition-colors cursor-pointer"
                                                title={$ui("Edit")}
                                            >
                                                <i className="ri-edit-line text-xs" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => onDelete(item.id)}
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
