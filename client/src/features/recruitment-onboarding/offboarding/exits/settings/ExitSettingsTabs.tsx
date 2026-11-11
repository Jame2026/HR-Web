import { memo } from "react";
import type { ExitSettingTab } from "./types";

interface ExitSettingsTabsProps {
  activeTab: ExitSettingTab;
  onChangeTab: (tab: ExitSettingTab) => void;
  exitTypesCount?: number;
  reasonTypesCount?: number;
}

export const ExitSettingsTabs = memo(function ExitSettingsTabs({
  activeTab,
  onChangeTab,
}: ExitSettingsTabsProps) {
  return (
    <div className="flex items-center gap-6 border-b border-slate-200 dark:border-slate-800 mb-5">
      <button
        type="button"
        onClick={() => onChangeTab("exit-type")}
        className={`pb-2.5 text-sm font-semibold transition-all relative flex items-center cursor-pointer ${
          activeTab === "exit-type"
            ? "text-[#0284c7] font-bold border-b-2 border-[#0284c7]"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        }`}
      >
        Exit Type
      </button>

      <button
        type="button"
        onClick={() => onChangeTab("reason-type")}
        className={`pb-2.5 text-sm font-semibold transition-all relative flex items-center cursor-pointer ${
          activeTab === "reason-type"
            ? "text-[#0284c7] font-bold border-b-2 border-[#0284c7]"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        }`}
      >
        Reason Type
      </button>
      <button type="button" onClick={() => onChangeTab("status-type")} className={`pb-2.5 text-sm font-semibold transition-all relative flex items-center cursor-pointer ${activeTab === "status-type" ? "text-[#0284c7] font-bold border-b-2 border-[#0284c7]" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"}`}>
        Status Type
      </button>
    </div>
  );
});
