import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { memo } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import type { AssetCategoryCardConfig } from "../../../constants";

export interface CategoryCardWithMetrics extends AssetCategoryCardConfig {
    metrics: {
        total: number;
        assigned: number;
        issue: number;
        available: number;
    };
}

interface AssetCategoryTableRowProps {
    card: CategoryCardWithMetrics;
    canManage: boolean;
    selected: boolean;
    selectionDisabled: boolean;
    onToggleSelection: (id: string) => void;
    onSelectCategory: (name: string) => void;
    onViewCategory: (id: string) => void;
    onOpenAssetModalForCategory: (name: string) => void;
    onEditCategory: (card: AssetCategoryCardConfig) => void;
    onDeleteCategory: (id: string) => void;
}

export const AssetCategoryTableRow = memo(function AssetCategoryTableRow({
    card,
    canManage,
    selected,
    selectionDisabled,
    onToggleSelection,
    onSelectCategory,
    onViewCategory,
    onOpenAssetModalForCategory,
    onEditCategory,
    onDeleteCategory,
}: AssetCategoryTableRowProps) {
    const $ui = useAppUiText();
    return (
        <tr className={`border-b border-border hover:bg-muted/40 ${selected ? "bg-primary/5" : ""}`}>
            {canManage && (
                <td className="w-12 px-4">
                    <Checkbox
                        checked={selected}
                        disabled={selectionDisabled || card.metrics.total > 0}
                        title={card.metrics.total > 0 ? $ui("This category contains assets. Move them to another category before deleting it") : undefined}
                        onCheckedChange={() => onToggleSelection(card.id)}
                        aria-label={$ui("Select {{value0}}", { value0: card.name })}
                    />
                </td>
            )}
            <th scope="row" className="px-5 py-4 text-left font-medium">
                <button type="button" onClick={() => onSelectCategory(card.name)} className="inline-flex items-center gap-2 text-left hover:text-primary hover:underline">
                    <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: card.color && /^#[0-9a-fA-F]{6}$/.test(card.color) ? card.color : '#2563eb' }} />
                    {card.name}
                </button>
            </th>
            <td className="px-4">{card.subType || "—"}</td>
            <td className="px-4">
                <div className="flex max-w-xs flex-wrap gap-1.5">
                    {card.trackingBadges?.length ? card.trackingBadges.map((badge) => (
                        <span key={badge} className="rounded-full border border-border bg-muted/50 px-2 py-0.5 text-xs text-muted-foreground">
                            {$ui(badge)}
                        </span>
                    )) : "—"}
                </div>
            </td>
            <td className="px-3 text-center tabular-nums">{card.metrics.total}</td>
            <td className="px-3 text-center tabular-nums">{card.metrics.assigned}</td>
            <td className="px-3 text-center font-medium tabular-nums text-emerald-700 dark:text-emerald-400">{card.metrics.available}</td>
            <td className="px-4 text-right">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button type="button" aria-label={`${$ui("Category")}: ${card.name}`} className="inline-grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            <i className="ri-more-2-fill text-lg" aria-hidden="true" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent data-asset-popup="" align="end">
                        <DropdownMenuItem onSelect={() => onViewCategory(card.id)}>{$ui("View Details")}</DropdownMenuItem>
                        {canManage && (
                            <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onSelect={() => onOpenAssetModalForCategory(card.name)}>{$ui("+ Add Asset")}</DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => onEditCategory(card)}>{$ui("Edit Category")}</DropdownMenuItem>
                                <DropdownMenuItem disabled={selectionDisabled} className="text-destructive" onSelect={() => onDeleteCategory(card.id)}>{$ui("Delete Category")}</DropdownMenuItem>
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </td>
        </tr>
    );
});
