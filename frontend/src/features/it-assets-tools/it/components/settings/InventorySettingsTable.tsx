import { AssetExportMenu } from "../assets/AssetExportMenu";
import { exportAssetRows } from "../../exportUtils";
import { AssetSearchInput } from "../shared/AssetSearchInput";
import { AssetSelect } from "../shared/AssetSelect";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { memo, useState, type ReactNode } from "react";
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
    searchQuery: string;
    onSearchChange: (value: string) => void;
    statusFilter: "all" | "Active" | "Inactive";
    onStatusChange: (value: "all" | "Active" | "Inactive") => void;
    importControl?: ReactNode;
}

export const InventorySettingsTable = memo(function InventorySettingsTable({
    items,
    activeTab,
    canManage,
    ready,
    saving,
    onEdit,
    onDelete,
    searchQuery,
    onSearchChange,
    statusFilter,
    onStatusChange,
    importControl,
}: InventorySettingsTableProps) {
    const $ui = useAppUiText();
    // Locations come from every business unit, so show which BU each one belongs to.
    const showBusinessUnit = activeTab === "locations";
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
        <section className="asset-directory" aria-label={$ui(nameColumnTitle)}>
            <div className="asset-directory-toolbar flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                    <div className="w-36 shrink-0">
                        <AssetSelect
                            aria-label={$ui("Filter by status")}
                            value={statusFilter}
                            onChange={(event) => onStatusChange(event.target.value as "all" | "Active" | "Inactive")}
                            className="asset-toolbar-select w-full"
                        >
                            <option value="all">{$ui("All Statuses")}</option>
                            <option value="Active">{$ui("Active")}</option>
                            <option value="Inactive">{$ui("Inactive")}</option>
                        </AssetSelect>
                    </div>
                    <AssetSearchInput value={searchQuery} onValueChange={onSearchChange} aria-label={$ui("Search")} />
                </div>

                <div className="asset-directory-tools flex flex-wrap items-center gap-2">
                    {canManage && selected.length > 0 && (
                        <button
                            type="button"
                            disabled={disabled}
                            onClick={() => void remove(selected)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border !border-destructive/40 px-3 text-xs font-medium !text-destructive hover:!bg-destructive/5 disabled:opacity-50"
                        >
                            <i className="ri-delete-bin-line" aria-hidden="true" />
                            {$ui("Delete Selected ({{value0}})", { value0: selected.length })}
                        </button>
                    )}
                    {importControl}
                    <AssetExportMenu
                        disabled={!ready || !items.length}
                        onExport={(format) =>
                            exportAssetRows(
                                (selected.length ? items.filter((item) => selected.includes(item.id)) : items).map(
                                    (item) => ({
                                        Name: item.name,
                                        ...(showBusinessUnit ? { "Business Unit": (item as AssetLocation).businessUnit || "" } : {}),
                                        Remark: item.remark,
                                        Status: item.status,
                                    }),
                                ),
                                `asset_${activeTab}`,
                                format,
                            )
                        }
                    />
                </div>
            </div>

            <div className="asset-directory-scroll">
                <table className="asset-directory-table w-full text-left text-xs border-collapse">
                    <thead>
                        <tr className="border-b border-border text-[11px] font-medium text-foreground">
                            {canManage && (
                                <th scope="col" className="w-10 px-4">
                                    <Checkbox
                                        aria-label={$ui("Select all on this page")}
                                        disabled={disabled || !items.length}
                                        checked={allChecked || (selected.length ? "indeterminate" : false)}
                                        onCheckedChange={() => setSelection(allChecked ? [] : visibleIds)}
                                    />
                                </th>
                            )}
                            <th className="px-4 py-3 w-16 text-foreground font-medium">{$ui("No.")}</th>
                            <th className="px-4 py-3 text-foreground font-medium">{$ui(nameColumnTitle)}</th>
                            {showBusinessUnit && <th className="px-4 py-3 text-foreground font-medium">{$ui("Business Unit (BU)")}</th>}
                            <th className="px-4 py-3 text-foreground font-medium">{$ui("Remark")}</th>
                            <th className="px-4 py-3 w-28 text-foreground font-medium">{$ui("Status")}</th>
                            {canManage && (
                                <th className="px-4 py-3 w-44 text-right text-foreground font-medium">{$ui("Action")}</th>
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {items.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={(canManage ? 6 : 4) + (showBusinessUnit ? 1 : 0)}
                                    className="px-4 py-8 text-center text-xs text-muted-foreground"
                                >
                                    {$ui("No records found")}
                                </td>
                            </tr>
                        ) : (
                            items.map((item, index) => (
                                <tr key={item.id} className="border-b border-border hover:bg-accent/40 transition-colors">
                                    {canManage && (
                                        <td className="px-4">
                                            <Checkbox
                                                aria-label={$ui("Select {{value0}}", { value0: item.name })}
                                                disabled={disabled}
                                                checked={selected.includes(item.id)}
                                                onCheckedChange={(checked) =>
                                                    setSelection((current) =>
                                                        checked
                                                            ? [...current, item.id]
                                                            : current.filter((id) => id !== item.id),
                                                    )
                                                }
                                            />
                                        </td>
                                    )}
                                    <td className="px-4 py-3 text-foreground font-medium">{index + 1}</td>
                                    <td className="px-4 py-3 text-foreground font-medium">{item.name}</td>
                                    {showBusinessUnit && <td className="px-4 py-3 text-foreground">{(item as AssetLocation).businessUnit || "—"}</td>}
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
                                            <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    disabled={disabled}
                                                    onClick={() => onEdit(item)}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                                                    title={$ui("Edit")}
                                                >
                                                    <i className="ri-edit-line text-xs" aria-hidden="true" />
                                                    {$ui("Edit")}
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={disabled}
                                                    onClick={() => void remove([item.id])}
                                                    className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/40 px-3 py-1.5 text-xs text-destructive transition-colors hover:bg-destructive/5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                                                    title={$ui("Delete")}
                                                >
                                                    <i className="ri-delete-bin-line text-xs" aria-hidden="true" />
                                                    {$ui("Delete")}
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
        </section>
    );
});
