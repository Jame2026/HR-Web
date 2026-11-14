import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface LeaveDeductionPeriodSectionProps {
  showDeductionPeriod: boolean;
  setShowDeductionPeriod: React.Dispatch<React.SetStateAction<boolean>>;
  requestedDays: number;
  remainingAfterLeave: number | string;
  isOverBalance: boolean;
}

export function LeaveDeductionPeriodSection({
  showDeductionPeriod,
  setShowDeductionPeriod,
  requestedDays,
  remainingAfterLeave,
  isOverBalance,
}: LeaveDeductionPeriodSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col sm:flex-row items-start gap-1.5 sm:gap-6 pt-1">
      <div className="hidden sm:block sm:w-36 md:w-44 shrink-0" />

      <div className="w-full max-w-md space-y-2">
        <button
          type="button"
          onClick={() => setShowDeductionPeriod((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] active:scale-[0.99] text-white text-xs font-semibold rounded shadow-2xs transition-colors cursor-pointer"
        >
          <i className="ri-information-line text-sm" />
          <span>{showDeductionPeriod ? $ui("Hide deduction period") : $ui("Show deduction period")}</span>
        </button>

        {showDeductionPeriod && (
          <div className="p-3 bg-muted border border-border rounded text-xs space-y-1.5 animate-in fade-in-50 duration-100 shadow-2xs">
            <div className="flex justify-between items-center text-foreground">
              <span className="font-medium">{$ui("Requested Period:")}</span>
              <span className="font-bold text-foreground">
                {requestedDays} {requestedDays === 1 ? $ui("day") : $ui("days")}
              </span>
            </div>
            <div className="flex justify-between items-center font-bold border-t border-border pt-1.5">
              <span className="text-foreground">{$ui("Balance After Leave:")}</span>
              <span className={isOverBalance ? "text-rose-600 font-extrabold" : "text-emerald-600 font-extrabold"}>
                {typeof remainingAfterLeave === "number" ? $ui("{{value0}} days", { value0: (remainingAfterLeave) }) : remainingAfterLeave}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
