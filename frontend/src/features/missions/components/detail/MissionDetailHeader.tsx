import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface MissionDetailHeaderProps {
  title: string;
  onClose: () => void;
}

export const MissionDetailHeader: React.FC<MissionDetailHeaderProps> = ({ title, onClose }) => {
  const $ui = useAppUiText();
  return (
    <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted">
      <div>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Mission & Working Outside Details")}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 hover:bg-accent transition-colors cursor-pointer"
        aria-label={$ui("Close")}
      >
        <i className="ri-close-line text-lg" />
      </button>
    </div>
  );
};

