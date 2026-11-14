import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface OvertimeSummaryCardProps {
  calculatedHours: number;
  overtimeType: string;
  fromDate: string;
  toDate: string;
  inHour: string;
  inMinute: string;
  inPeriod: "AM" | "PM";
  outHour: string;
  outMinute: string;
  outPeriod: "AM" | "PM";
  breakMinutes: number;
  saving: boolean;
  formMode?: "direct" | "request" | "request_for";
  onBack: () => void;
}

export const OvertimeSummaryCard = memo(function OvertimeSummaryCard({
  calculatedHours,
  overtimeType,
  fromDate,
  toDate,
  inHour,
  inMinute,
  inPeriod,
  outHour,
  outMinute,
  outPeriod,
  breakMinutes,
  saving,
  formMode = "direct",
  onBack,
}: OvertimeSummaryCardProps) {
  const $ui = useAppUiText();
  const isRequest = formMode === "request";
  const isStaffRequest = formMode === "request_for";
  const submitLabel = { direct: "Save Overtime Entry", request: "Submit Overtime Request", request_for: "Submit Staff Request" }[formMode];

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-border shadow-2xs space-y-4">
      <div className="flex items-center gap-2 pb-2.5 border-b border-border">
        <span className="w-6 h-6 rounded-lg bg-primary/10 text-primary dark:text-sky-400 flex items-center justify-center text-xs">
          <i className="ri-pie-chart-line font-bold" />
        </span>
        <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">{$ui("Overtime Summary")}</h3>
      </div>

      {/* Calculated Hours Display */}
      <div className="p-4 rounded-xl bg-gradient-to-br from-primary/5 via-sky-500/5 to-transparent dark:from-sky-950/40 border border-primary/15 dark:border-sky-800/40 text-center">
        <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Total Overtime")}</p>
        <div className="flex items-baseline justify-center gap-1.5">
          <span className="text-3xl sm:text-4xl font-black text-primary dark:text-sky-300">
            {calculatedHours}
          </span>
          <span className="text-xs font-bold text-muted-foreground">{$ui("Hours")}</span>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">
          {breakMinutes > 0 ? $ui("({{value0}}m break deducted)", { value0: (breakMinutes) }) : $ui("No break deduction")}
        </p>
      </div>

      {/* Key Details List */}
      <div className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between py-1 border-b border-border">
          <span className="text-muted-foreground font-medium">{$ui("Type")}</span>
          <span className="font-bold text-foreground text-right">{overtimeType}</span>
        </div>
        <div className="flex items-center justify-between py-1 border-b border-border">
          <span className="text-muted-foreground font-medium">{$ui("Dates")}</span>
          <span className="font-semibold text-foreground text-right">
            {fromDate === toDate ? fromDate : $ui("{{value0}} → {{value1}}", { value0: (fromDate), value1: (toDate) })}
          </span>
        </div>
        <div className="flex items-center justify-between py-1 border-b border-border">
          <span className="text-muted-foreground font-medium">{$ui("Hours")}</span>
          <span className="font-mono font-bold text-foreground">
            {inHour}:{inMinute} {inPeriod} - {outHour}:{outMinute} {outPeriod}
          </span>
        </div>
        <div className="flex items-center justify-between py-1">
          <span className="text-muted-foreground font-medium">{$ui("Status")}</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
            isRequest || isStaffRequest
              ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/50"
              : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50"
          }`}>
            {isRequest || isStaffRequest ? $ui("Pending Approval") : $ui("Direct Entry")}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-3 border-t border-border space-y-2">
        <button
          type="submit"
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-primary hover:bg-[#1E3166] text-primary-foreground text-xs font-bold rounded-xl shadow-xs hover:shadow-md transition-all cursor-pointer disabled:opacity-50"
        >
          <i className="ri-save-line text-sm" />
          <span>
            {saving ? $ui("Submitting...") : submitLabel}
          </span>
        </button>

        <button
          type="button"
          onClick={onBack}
          disabled={saving}
          className="w-full flex items-center justify-center gap-1.5 py-2 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-xl transition-all cursor-pointer"
        >
          <i className="ri-close-line text-sm" />
          <span>{$ui("Cancel & Return")}</span>
        </button>
      </div>
    </div>
  );
});
