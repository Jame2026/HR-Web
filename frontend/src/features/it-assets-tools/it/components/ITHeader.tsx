import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import type { ITTabType } from "../types";

interface ITHeaderProps {
    canManage: boolean;
    onOpenAssetModal: () => void;
    onOpenSettings?: () => void;
    tab?: ITTabType;
    registerList?: boolean;
}

export const ITHeader = memo(function ITHeader({
    canManage,
    onOpenAssetModal,
    onOpenSettings,
    tab = "assets",
    registerList = false,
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
                <h1 className={registerList || tab === "assets" ? "asset-directory-heading" : "text-base font-medium text-foreground tracking-tight"}>
                    {registerList ? $ui("Register Asset") : tab === "assets"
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
                {canManage && (registerList ? (
                    <>
                        <button type="button" onClick={onOpenAssetModal} className="asset-directory-create bg-primary text-primary-foreground">
                            <i className="ri-add-line" aria-hidden="true" />
                            {$ui("Register Asset")}
                        </button>
                        {onOpenSettings && (
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button type="button" aria-label={$ui("More options")} className="grid size-10 place-items-center rounded-[10px] border border-input bg-card text-foreground shadow-sm hover:bg-muted">
                                        <i className="ri-more-fill" aria-hidden="true" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onSelect={onOpenSettings}>
                                        <i className="ri-settings-3-line" aria-hidden="true" />
                                        {$ui("Setting")}
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </>
                ) : (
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
                ))}
            </div>
        </div>
    );
});
