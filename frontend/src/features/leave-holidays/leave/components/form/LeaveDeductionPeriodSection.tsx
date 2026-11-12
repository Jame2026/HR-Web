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
          <span>{showDeductionPeriod ? "Hide deduction period" : "Show deduction period"}</span>
        </button>

        {showDeductionPeriod && (
          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded text-xs space-y-1.5 animate-in fade-in-50 duration-100 shadow-2xs">
            <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
              <span className="font-medium">Requested Period:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {requestedDays} {requestedDays === 1 ? "day" : "days"}
              </span>
            </div>
            <div className="flex justify-between items-center font-bold border-t border-slate-200 dark:border-slate-700 pt-1.5">
              <span className="text-slate-700 dark:text-slate-200">Balance After Leave:</span>
              <span className={isOverBalance ? "text-rose-600 font-extrabold" : "text-emerald-600 font-extrabold"}>
                {typeof remainingAfterLeave === "number" ? `${remainingAfterLeave} days` : remainingAfterLeave}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
