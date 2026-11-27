import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/shared/components/ui/dropdown-menu";

interface AssetCategoryHeaderActionsProps {
    canManage?: boolean;
    showCategoryDropdown: boolean;
    setShowCategoryDropdown: (val: boolean) => void;
    onOpenCreateCategory: () => void;
    onOpenRegisterAsset: () => void;
    onOpenTypeSettings: () => void;
}

export const AssetCategoryHeaderActions = memo(function AssetCategoryHeaderActions({
    canManage = false,
    showCategoryDropdown,
    setShowCategoryDropdown,
    onOpenCreateCategory,
    onOpenRegisterAsset,
    onOpenTypeSettings,
}: AssetCategoryHeaderActionsProps) {
    const $ui = useAppUiText();
    return (
        <div className="flex items-center justify-between pt-1">
            <h2 className="text-base font-medium text-foreground tracking-tight">{$ui("Asset Category")}</h2>
            {canManage && (
                <DropdownMenu open={showCategoryDropdown} onOpenChange={setShowCategoryDropdown}>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            onClick={(event) => event.stopPropagation()}
                            className="asset-action inline-flex items-center gap-2 rounded-sm bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            {$ui("Category")}
                            <i className="ri-arrow-down-s-line" aria-hidden="true" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={onOpenCreateCategory}>
                            <i className="ri-add-circle-line" aria-hidden="true" />
                            {$ui("Create Category")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={onOpenRegisterAsset}>
                            <i className="ri-box-3-line" aria-hidden="true" />
                            {$ui("Register Asset")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={onOpenTypeSettings}>
                            <i className="ri-settings-3-line" aria-hidden="true" />
                            {$ui("Setting")}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </div>
    );
});
