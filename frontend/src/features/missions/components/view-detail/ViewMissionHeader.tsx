import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface ViewMissionHeaderProps {
  onBack: () => void;
}

export const ViewMissionHeader: React.FC<ViewMissionHeaderProps> = ({ onBack }) => {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center justify-between pb-3 border-b border-border mb-6">
      <h1 className="text-xl font-normal text-foreground tracking-tight">{$ui("View Mission Detail")}</h1>
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-200/80 hover:bg-slate-300/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-medium rounded-sm transition-colors cursor-pointer"
      >
        <i className="ri-arrow-left-line text-xs" />
        <span>{$ui("Back")}</span>
      </button>
    </div>
  );
};

