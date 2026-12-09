import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { AssetSectionAction, AssetSectionHeader } from "../../shared/AssetSectionHeader";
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
        <AssetSectionHeader
            title={$ui("Asset Category")}
            action={canManage && <AssetSectionAction label={$ui("Create Category")} onClick={onOpenCreateCategory} />}
        />
    );
});
