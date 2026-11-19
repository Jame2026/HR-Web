import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ExitFormState } from "../../types";

interface ExitSeveranceSectionProps {
  form: ExitFormState;
  onChange: (field: keyof ExitFormState, value: any) => void;
}

export const ExitSeveranceSection = memo(function ExitSeveranceSection({
  form,
  onChange,
}: ExitSeveranceSectionProps) {
  const $ui = useAppUiText();
  const sev = form.severance_pay_info || {};

  const updateSev = (key: string, val: any) => {
    const updated = { ...sev, [key]: val };
    const total =
      (Number(updated.severance_amount) || 0) +
      (Number(updated.unused_leave_amount) || 0) +
      (Number(updated.notice_pay_amount) || 0);
    updated.total_amount = total;
    onChange("severance_pay_info", updated);
  };

  const amountInputClass =
    "w-full h-[36px] px-3.5 rounded-[6px] bg-white border border-slate-200 dark:border-border text-sm font-medium text-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]";

  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
      <div className="flex items-center justify-between gap-4 mb-5">
        <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider">{$ui("Serverance Pay Info")}</h3>
        <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-semibold text-foreground select-none">
          <input
            type="checkbox"
            checked={Boolean(sev.eligible)}
            onChange={(e) => updateSev("eligible", e.target.checked)}
            className="w-4 h-4 text-primary rounded border-input focus:ring-primary"
          />{$ui("Eligible for Severance")}</label>
      </div>

      {sev.eligible ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-muted p-3.5 rounded-[6px] border border-border">
          <div>
            <label className="block text-[11px] font-bold text-foreground mb-1">{$ui("Severance Amount ($)")}</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={sev.severance_amount || ""}
              onChange={(e) => updateSev("severance_amount", parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className={amountInputClass}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-foreground mb-1">{$ui("Unused Leave Pay ($)")}</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={sev.unused_leave_amount || ""}
              onChange={(e) => updateSev("unused_leave_amount", parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className={amountInputClass}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-foreground mb-1">{$ui("Notice Pay ($)")}</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={sev.notice_pay_amount || ""}
              onChange={(e) => updateSev("notice_pay_amount", parseFloat(e.target.value) || 0)}
              placeholder="0.00"
              className={amountInputClass}
            />
          </div>

          <div className="md:col-span-3 flex items-center justify-between pt-2 border-t border-border">
            <span className="text-sm font-extrabold text-foreground">{$ui("Total Severance Settlement:")}</span>
            <span className="font-mono text-sm font-black text-primary">
              ${$ui((sev.total_amount || 0).toLocaleString(getUiLocale("en-US"), { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
            </span>
          </div>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground italic py-1">{$ui("No severance pay required for this exit type (check &ldquo;Eligible for Severance&rdquo; above to specify severance compensation).")}</div>
      )}
    </div>
  );
});
