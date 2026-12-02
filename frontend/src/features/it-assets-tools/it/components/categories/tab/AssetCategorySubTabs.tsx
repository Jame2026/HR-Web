import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { SubTabType } from "../types";

interface AssetCategorySubTabsProps {
    subTab: SubTabType;
    onSelectSubTab: (tab: SubTabType) => void;
}

export const AssetCategorySubTabs = memo(function AssetCategorySubTabs({
    subTab,
    onSelectSubTab,
}: AssetCategorySubTabsProps) {
    const $ui = useAppUiText();
    return (
        <div className="flex items-center gap-5 border-b border-border">
            <button
                type="button"
                onClick={() => onSelectSubTab("category")}
                className={`pb-2.5 text-xs font-medium transition-all relative cursor-pointer ${
                    subTab === "category" ? "text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
            >
                <span>{$ui("Asset Category")}</span>
                {subTab === "category" && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
                )}
            </button>

            <button
                type="button"
                onClick={() => onSelectSubTab("setting")}
                className={`pb-2.5 text-xs font-medium transition-all relative cursor-pointer ${
                    subTab === "setting" ? "text-primary font-medium" : "text-muted-foreground hover:text-foreground"
                }`}
            >
                <span>{$ui("Asset Setting")}</span>
                {subTab === "setting" && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
                )}
            </button>
        </div>
    );
});
