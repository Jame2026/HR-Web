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
  return (
    <div className="flex items-center gap-8 border-b border-slate-200/80">
      <button
        type="button"
        onClick={() => onSelectSubTab("category")}
        className={`pb-3 text-sm font-bold transition-all relative cursor-pointer ${
          subTab === "category" ? "text-[#253C7D]" : "text-slate-500 hover:text-slate-800"
        }`}
      >
        <span>Asset Category</span>
        {subTab === "category" && (
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#253C7D] rounded-full" />
        )}
      </button>

      <button
        type="button"
        onClick={() => onSelectSubTab("setting")}
        className={`pb-3 text-sm font-semibold transition-all relative cursor-pointer ${
          subTab === "setting" ? "text-[#253C7D] font-bold" : "text-slate-500 hover:text-slate-800"
        }`}
      >
        <span>Asset Setting</span>
        {subTab === "setting" && (
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#253C7D] rounded-full" />
        )}
      </button>
    </div>
  );
});
