import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AssetCategoryCardConfig } from "../../../constants";

export interface CategoryCardWithMetrics extends AssetCategoryCardConfig {
    metrics: {
        total: number;
        assigned: number;
        issue: number;
        available: number;
    };
}

interface AssetCategoryCardItemProps {
    card: CategoryCardWithMetrics;
    canManage: boolean;
    activeMenuId: string | null;
    setActiveMenuId: (id: string | null) => void;
    onSelectCategory: (name: string) => void;
    onViewCategory: (id: string) => void;
    onOpenAssetModalForCategory: (name: string) => void;
    onEditCategory: (card: AssetCategoryCardConfig) => void;
    onDeleteCategory: (id: string) => void;
}

export const AssetCategoryCardItem = memo(function AssetCategoryCardItem({
    card,
    canManage,
    activeMenuId,
    setActiveMenuId,
    onSelectCategory,
    onViewCategory,
    onOpenAssetModalForCategory,
    onEditCategory,
    onDeleteCategory,
}: AssetCategoryCardItemProps) {
    const $ui = useAppUiText();
    return (
        <div className="asset-card bg-white border border-border flex flex-col justify-between group">
            <div>
                {/* Card Top: Title & 3-dot Menu */}
                <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                        <button
                            type="button"
                            onClick={() => onSelectCategory(card.name)}
                            className="asset-card-title text-foreground cursor-pointer hover:text-primary transition-colors"
                            title={card.name}
                        >
                            {card.name}
                        </button>
                    </div>

                    <div className="relative shrink-0">
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuId(activeMenuId === card.id ? null : card.id);
                            }}
                            aria-label={`${$ui("Category")}: ${card.name}`}
                            id={`asset-category-menu-${card.id}`}
                            aria-expanded={activeMenuId === card.id}
                            className="w-7 h-7 rounded text-muted-foreground hover:text-foreground hover:bg-accent flex items-center justify-center transition-colors cursor-pointer"
                        >
                            <i className="ri-more-2-fill text-sm" />
                        </button>

                        {/* Dropdown Menu */}
                        {activeMenuId === card.id && (
                            <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 top-6 w-44 rounded-lg bg-white border border-border shadow-xl py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveMenuId(null);
                                        onViewCategory(card.id);
                                    }}
                                    className="w-full text-left px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
                                >
                                    <i className="ri-information-line text-muted-foreground" aria-hidden="true" />
                                    <span>{$ui("View Details")}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveMenuId(null);
                                        onSelectCategory(card.name);
                                    }}
                                    className="w-full text-left px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
                                >
                                    <i className="ri-eye-line text-muted-foreground" />
                                    <span>
                                        {$ui("View Assets (")}
                                        {card.metrics.total})
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveMenuId(null);
                                        onOpenAssetModalForCategory(card.name);
                                    }}
                                    className="w-full text-left px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 flex items-center gap-2 cursor-pointer"
                                >
                                    <i className="ri-add-circle-line" />
                                    <span>{$ui("+ Add Asset")}</span>
                                </button>
                                {canManage && (
                                    <>
                                        <div className="my-1 border-t border-border" />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setActiveMenuId(null);
                                                onEditCategory(card);
                                            }}
                                            className="w-full text-left px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
                                        >
                                            <i className="ri-edit-line text-muted-foreground" />
                                            <span>{$ui("Edit Category")}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setActiveMenuId(null);
                                                onDeleteCategory(card.id);
                                            }}
                                            className="w-full text-left px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                                        >
                                            <i className="ri-delete-bin-line" />
                                            <span>{$ui("Delete Category")}</span>
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* SubType */}
                <p className="text-[11px] font-normal text-muted-foreground mt-1">{card.subType}</p>

                {/* Tracking Badges */}
                <div className="flex items-center gap-x-3 gap-y-0.5 flex-wrap mt-2">
                    {card.trackingBadges?.map((badge) => (
                        <span key={badge} className="py-0.5 text-[10px] text-muted-foreground whitespace-nowrap">
                            {badge}
                        </span>
                    ))}
                </div>

                {/* Attachments Document Count Indicator */}
                {card.attachments && card.attachments.length > 0 && (
                    <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium">
                        <i className="ri-attachment-line text-primary" />
                        <span>
                            {card.attachments.length} {$ui("document(s) attached")}
                        </span>
                    </div>
                )}

                {/* Seller & Serial Tracking Info if present */}
                {(card.sellerName ||
                    card.serialNumber ||
                    (card.serialNumbersList && card.serialNumbersList.length > 0)) && (
                    <div className="mt-2.5 pt-2 border-t border-border text-[10px] text-muted-foreground space-y-0.5">
                        {card.sellerName && (
                            <p className="truncate">
                                <span className="font-semibold text-foreground">{$ui("Seller:")}</span>{" "}
                                {card.sellerName}
                            </p>
                        )}
                        {card.serialNumbersList && card.serialNumbersList.length > 0 ? (
                            <p className="font-mono text-emerald-700">
                                <span className="font-semibold">{$ui("Batch S/N:")}</span>{" "}
                                {card.serialNumbersList.length}
                                {$ui("items")}
                            </p>
                        ) : card.serialNumber ? (
                            <p className="font-mono truncate">
                                <span className="font-semibold">S/N:</span> {card.serialNumber}
                            </p>
                        ) : null}
                    </div>
                )}
            </div>

            {/* 4-Column Stats Footer */}
            <div className="asset-card-metrics border-t border-border grid grid-cols-4 gap-2">
                <div className="px-1">
                    <p className="text-sm font-bold text-foreground leading-none">{card.metrics.total}</p>
                    <p className="text-[10px] text-muted-foreground font-medium mt-1">{$ui("Total")}</p>
                </div>

                <div className="px-1">
                    <p className="text-sm font-bold text-foreground leading-none">{card.metrics.assigned}</p>
                    <p className="text-[10px] text-muted-foreground font-medium mt-1">{$ui("Assigned")}</p>
                </div>

                <div className="px-1">
                    <p className="text-sm font-bold text-foreground leading-none">{card.metrics.issue}</p>
                    <p className="text-[10px] text-muted-foreground font-medium mt-1">{$ui("Issue")}</p>
                </div>

                <div className="px-1">
                    <p className="text-sm font-bold text-emerald-700 leading-none">{card.metrics.available}</p>
                    <p className="text-[10px] text-emerald-700 font-medium mt-1">{$ui("Available")}</p>
                </div>
            </div>
        </div>
    );
});
