import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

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
    <>
      {/* Desktop: button + breakdown; mobile previews live beside the date fields. */}
      <div className="hidden md:block">
        <FieldRow label="">
          <div className="max-w-md space-y-2">
            <button
              type="button"
              onClick={() => setShowDeductionPeriod((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-slate-200 dark:border-border dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <i className="ri-information-line text-sm text-[#0284c7]" />
              <span>{showDeductionPeriod ? $ui("Hide deduction period") : $ui("Show deduction period")}</span>
            </button>

            {showDeductionPeriod && (
              <div className="space-y-1.5 rounded-[6px] border border-border bg-muted p-3 text-xs shadow-xs animate-in fade-in-50 duration-100">
                <div className="flex items-center justify-between text-foreground">
                  <span className="font-medium">{$ui("Requested Period:")}</span>
                  <span className="font-bold text-foreground">
                    {requestedDays} {requestedDays === 1 ? $ui("day") : $ui("days")}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-1.5 font-bold">
                  <span className="text-foreground">{$ui("Balance After Leave:")}</span>
                  <span className={isOverBalance ? "font-extrabold text-rose-600" : "font-extrabold text-emerald-600"}>
                    {typeof remainingAfterLeave === "number" ? $ui("{{value0}} days", { value0: (remainingAfterLeave) }) : remainingAfterLeave}
                  </span>
                </div>
              </div>
            )}
          </div>
        </FieldRow>
      </div>
    </>
  );
}