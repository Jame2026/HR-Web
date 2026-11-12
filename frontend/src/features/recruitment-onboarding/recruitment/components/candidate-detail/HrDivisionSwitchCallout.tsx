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
    wrapper: "bg-slate-100 border-slate-200 text-slate-800",
    icon: "text-slate-600",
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
  const styles = THEME_CLASSES[theme] || THEME_CLASSES.indigo;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div className={`p-3 border rounded-xl flex items-center gap-2.5 text-xs ${styles.wrapper}`}>
        <i className={`${icon} ${styles.icon} shrink-0 text-base`} />
        <span>{message}</span>
      </div>
      {canSwitchToHr && (
        <button
          type="button"
          onClick={onSwitchToHr}
          className="px-4 py-2.5 bg-[#253C7D] hover:bg-[#1E3064] text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
        >
          <i className="ri-arrow-left-right-line" />
          Switch to HR Division &amp; Review
        </button>
      )}
    </div>
  );
});
