import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
interface AssetCategoryHeaderActionsProps {
    canManage?: boolean;
    onOpenCreateCategory: () => void;
}

export const AssetCategoryHeaderActions = memo(function AssetCategoryHeaderActions({
    canManage = false,
    onOpenCreateCategory,
}: AssetCategoryHeaderActionsProps) {
    const $ui = useAppUiText();
    return (
        <div className="flex items-center justify-between pt-1">
            <h2 className="text-base font-medium text-foreground tracking-tight">{$ui("Asset Category")}</h2>
            {canManage && (
                <button
                    type="button"
                    onClick={onOpenCreateCategory}
                    className="asset-action inline-flex items-center gap-2 rounded-sm bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                    <i className="ri-add-circle-line" aria-hidden="true" />
                    {$ui("Create Category")}
                </button>
            )}
        </div>
    );
});
