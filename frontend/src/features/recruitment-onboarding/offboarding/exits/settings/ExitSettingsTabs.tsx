import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
  return (
    <div className="flex items-center gap-6 border-b border-border mb-5">
      <button
        type="button"
        onClick={() => onChangeTab("exit-type")}
        className={`pb-2.5 text-sm font-semibold transition-all relative flex items-center cursor-pointer ${
          activeTab === "exit-type"
            ? "text-[#0284c7] font-bold border-b-2 border-[#0284c7]"
            : "text-muted-foreground hover:text-foreground dark:hover:text-slate-200"
        }`}
      >{$ui("Exit Type")}</button>

      <button
        type="button"
        onClick={() => onChangeTab("reason-type")}
        className={`pb-2.5 text-sm font-semibold transition-all relative flex items-center cursor-pointer ${
          activeTab === "reason-type"
            ? "text-[#0284c7] font-bold border-b-2 border-[#0284c7]"
            : "text-muted-foreground hover:text-foreground dark:hover:text-slate-200"
        }`}
      >{$ui("Reason Type")}</button>
      <button type="button" onClick={() => onChangeTab("status-type")} className={`pb-2.5 text-sm font-semibold transition-all relative flex items-center cursor-pointer ${activeTab === "status-type" ? "text-[#0284c7] font-bold border-b-2 border-[#0284c7]" : "text-muted-foreground hover:text-foreground dark:hover:text-slate-200"}`}>{$ui("Status Type")}</button>
    </div>
  );
});
