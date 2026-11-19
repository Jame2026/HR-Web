import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface AssetCategoryHeaderActionsProps {
  canManage?: boolean;
  showCategoryDropdown: boolean;
  setShowCategoryDropdown: (val: boolean) => void;
  onOpenCreateCategory: () => void;
  onOpenRegisterAsset: () => void;
}

export const AssetCategoryHeaderActions = memo(function AssetCategoryHeaderActions({
  canManage = false,
  showCategoryDropdown,
  setShowCategoryDropdown,
  onOpenCreateCategory,
  onOpenRegisterAsset,
}: AssetCategoryHeaderActionsProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center justify-between pt-1">
      <h2 className="text-base font-medium text-foreground tracking-tight">{$ui("Asset Category")}</h2>

      {canManage && <div className="relative">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowCategoryDropdown(!showCategoryDropdown);
          }}
          className="asset-action px-3.5 py-1.5 rounded-sm bg-primary hover:bg-[#1E2E5D] text-primary-foreground text-xs font-medium flex items-center gap-2 transition-all cursor-pointer shadow-none"
        >
          <span>{$ui("Category")}</span>
          <i className="ri-arrow-down-s-line text-xs" />
        </button>

        {/* Dropdown Menu */}
        {showCategoryDropdown && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-9 w-48 rounded-md bg-white border border-border shadow-md py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs"
          >
            <button
              type="button"
              onClick={onOpenCreateCategory}
              className="w-full text-left px-4 py-2 text-xs font-medium text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
            >
              <i className="ri-add-circle-line text-base text-muted-foreground" />
              <span>{$ui("Create Category")}</span>
            </button>
            <button
              type="button"
              onClick={onOpenRegisterAsset}
              className="w-full text-left px-4 py-2 text-xs font-medium text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
            >
              <i className="ri-box-3-line text-base text-muted-foreground" />
              <span>{$ui("Register Asset")}</span>
            </button>
          </div>
        )}
      </div>}
    </div>
  );
});
