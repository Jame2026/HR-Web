import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import type { ITTabType } from "../types";

interface ITHeaderProps {
    canManage: boolean;
    onOpenAssetModal: () => void;
    onOpenSettings?: () => void;
    onRequestPurchase?: () => void;
    onRequestRepair?: () => void;
    tab?: ITTabType;
}

export const ITHeader = memo(function ITHeader({
    canManage,
    onOpenAssetModal,
    onOpenSettings,
    onRequestPurchase,
    onRequestRepair,
    tab = "assets",
}: ITHeaderProps) {
    const $ui = useAppUiText();
    const [showAssetMenu, setShowAssetMenu] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setShowAssetMenu(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="flex items-center justify-between gap-4 mb-4 select-none">
            {/* Title matching Screenshot 1 */}
            <div>
                <h1 className="text-base font-medium text-foreground tracking-tight">
                    {tab === "assets"
                        ? $ui("Asset Inventory")
                        : tab === "categories"
                          ? $ui("Asset Categories")
                          : tab === "tickets"
                            ? $ui("Helpdesk Tickets")
                            : tab === "stationery"
                              ? $ui("Stationery & Supplies")
                              : tab === "settings"
                                ? $ui("Setting")
                                : $ui("Enterprise Security")}
                </h1>
            </div>

            {/* Right Action Button matching Screenshot 1 */}
            <div className="flex items-center gap-2">
                {canManage && (
                    <div className="relative" ref={menuRef}>
                        <button
                            type="button"
                            onClick={() => setShowAssetMenu((prev) => !prev)}
                            className="asset-action inline-flex items-center gap-2 bg-primary hover:bg-[#1E2E5D] text-primary-foreground px-3.5 py-1.5 rounded-sm text-xs font-medium transition-all shadow-none cursor-pointer active:scale-98"
                        >
                            <span>{$ui("New")}</span>
                            <i className="ri-arrow-down-s-line text-xs ml-0.5" aria-hidden="true" />
                        </button>

                        {showAssetMenu && (
                            <div className="absolute right-0 mt-2 w-max whitespace-nowrap bg-white rounded-md shadow-md border border-border py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs">
                                {/* Popover Triangle Arrow Pointer */}
                                <div className="absolute -top-1.5 right-6 w-3 h-3 bg-white border-t border-l border-border rotate-45 z-40" />

                                <button
                                    type="button"
                                    onClick={() => {
                                        onOpenAssetModal();
                                        setShowAssetMenu(false);
                                    }}
                                    className="w-full px-4 py-2 text-left text-foreground hover:bg-accent flex items-center gap-2.5 font-medium relative z-50 cursor-pointer"
                                >
                                    <i
                                        className="ri-add-circle-line text-muted-foreground text-base"
                                        aria-hidden="true"
                                    />
                                    <span className="text-foreground text-xs">{$ui("Create Asset Inventory")}</span>
                                </button>

                                {onRequestPurchase && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onRequestPurchase();
                                            setShowAssetMenu(false);
                                        }}
                                        className="relative z-50 flex w-full items-center gap-2.5 px-4 py-2 text-left hover:bg-accent"
                                    >
                                        <i className="ri-shopping-cart-line" aria-hidden="true" />
                                        {$ui("Request Purchase")}
                                    </button>
                                )}
                                {onRequestRepair && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onRequestRepair();
                                            setShowAssetMenu(false);
                                        }}
                                        className="relative z-50 flex w-full items-center gap-2.5 px-4 py-2 text-left hover:bg-accent"
                                    >
                                        <i className="ri-tools-line" aria-hidden="true" />
                                        {$ui("Request Repair")}
                                    </button>
                                )}
                                {onOpenSettings && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onOpenSettings();
                                            setShowAssetMenu(false);
                                        }}
                                        className="w-full px-4 py-2 text-left text-foreground hover:bg-accent flex items-center gap-2.5 font-medium relative z-50 cursor-pointer"
                                    >
                                        <i
                                            className="ri-settings-3-line text-muted-foreground text-base"
                                            aria-hidden="true"
                                        />
                                        <span className="text-foreground text-xs">{$ui("Setting")}</span>
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
});
