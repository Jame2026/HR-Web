import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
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

    return (
        <div className="flex items-center justify-between gap-4 mb-4 select-none">
            {/* Title matching Screenshot 1 */}
            <div>
                <h1 className={registerList || tab === "assets" ? "asset-directory-heading" : "text-base font-medium text-foreground tracking-tight"}>
                    {registerList || tab === "assets"
                        ? $ui("Register Asset")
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
                                    <button type="button" aria-label={$ui("More options")} className="grid size-10 place-items-center rounded-lg border border-input bg-card text-foreground shadow-sm hover:bg-muted">
                                        <i className="ri-more-fill" aria-hidden="true" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent data-asset-popup="" align="end">
                                    <DropdownMenuItem onSelect={onOpenSettings}>
                                        <i className="ri-settings-3-line" aria-hidden="true" />
                                        {$ui("Setting")}
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </>
                ) : (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className="asset-action group inline-flex items-center gap-2 bg-primary hover:bg-[#1E2E5D] text-primary-foreground px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all shadow-none cursor-pointer active:scale-98"
                            >
                                <span>{$ui("New")}</span>
                                <i className="ri-arrow-down-s-line ml-0.5 text-xs transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent data-asset-popup="" align="end">
                            <DropdownMenuItem onSelect={onOpenAssetModal}>
                                <i className="ri-add-circle-line text-base text-muted-foreground" aria-hidden="true" />
                                {$ui("Register Asset")}
                            </DropdownMenuItem>
                            {onOpenSettings && (
                                <DropdownMenuItem onSelect={onOpenSettings}>
                                    <i className="ri-settings-3-line text-base text-muted-foreground" aria-hidden="true" />
                                    {$ui("Setting")}
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                ))}
            </div>
        </div>
    );
});
