import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";

interface HrDivisionSwitchCalloutProps {
  icon: string;
  message: React.ReactNode;
  theme?: "indigo" | "slate" | "amber" | "emerald";
  canSwitchToHr: boolean;
  onSwitchToHr: () => void;
}

const THEME_CLASSES = {
  indigo: {
    wrapper: "bg-indigo-50/80 border-indigo-200 text-indigo-950",
    icon: "text-indigo-600",
  },
  slate: {
    wrapper: "bg-muted border-border text-foreground",
    icon: "text-foreground",
  },
  amber: {
    wrapper: "bg-amber-50/80 border-amber-200 text-amber-950",
    icon: "text-amber-600",
  },
  emerald: {
    wrapper: "bg-emerald-50/80 border-emerald-200 text-emerald-950",
    icon: "text-emerald-600",
  },
};

export const HrDivisionSwitchCallout = memo(function HrDivisionSwitchCallout({
  icon,
  message,
  theme = "indigo",
  canSwitchToHr,
  onSwitchToHr,
}: HrDivisionSwitchCalloutProps) {
  const $ui = useAppUiText();
  const styles = THEME_CLASSES[theme] || THEME_CLASSES.indigo;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className={`p-3 border rounded-sm flex items-center gap-2.5 text-xs ${styles.wrapper}`}>
        <i className={`${icon} ${styles.icon} shrink-0 text-base`} />
        <span>{message}</span>
      </div>
      {canSwitchToHr && (
        <button
          type="button"
          onClick={onSwitchToHr}
          className="px-4 py-2.5 bg-primary hover:bg-primary text-primary-foreground rounded-sm text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
        >
          <i className="ri-arrow-left-right-line" />{$ui("Switch to HR Division & Review")}</button>
      )}
    </div>
  );
});
