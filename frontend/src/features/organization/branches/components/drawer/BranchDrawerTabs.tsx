import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { BranchDrawerTabsProps } from "./types";

export const BranchDrawerTabs = memo(function BranchDrawerTabs({
  activeTab,
  setActiveTab,
  employeeCount,
}: BranchDrawerTabsProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex border-b border-border bg-white sticky top-0 z-10 shrink-0">
      <button
        type="button"
        onClick={() => setActiveTab("profile")}
        className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
          activeTab === "profile"
            ? "border-primary text-primary"
            : "border-transparent text-muted-foreground hover:text-foreground"
        }`}
      >
        <i className="ri-building-line text-sm" />{$ui("Company Profile")}</button>
      <button
        type="button"
        onClick={() => setActiveTab("operations")}
        className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
          activeTab === "operations"
            ? "border-primary text-primary"
            : "border-transparent text-muted-foreground hover:text-foreground"
        }`}
      >
        <i className="ri-time-line text-sm" />{$ui("Sites & Policies")}</button>
      <button
        type="button"
        onClick={() => setActiveTab("staff")}
        className={`flex-1 py-3 text-xs font-semibold text-center border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
          activeTab === "staff"
            ? "border-primary text-primary"
            : "border-transparent text-muted-foreground hover:text-foreground"
        }`}
      >
        <i className="ri-team-line text-sm" />{$ui("Staff (")}{employeeCount})
      </button>
    </div>
  );
});
