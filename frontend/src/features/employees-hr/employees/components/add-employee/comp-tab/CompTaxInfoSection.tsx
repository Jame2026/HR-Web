import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeFormState } from "../../../types";

interface CompTaxInfoSectionProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
}

export const CompTaxInfoSection = memo(function CompTaxInfoSection({
  form,
  onChange,
}: CompTaxInfoSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4 pt-4 border-t border-border">
      <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("TAX INFO")}</h3>

      <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] items-center gap-y-3 gap-x-6">
        <label className="text-xs font-semibold text-foreground sm:text-right">{$ui("Tax Salary")}</label>
        <div className="max-w-xl">
          <div className="flex rounded-md overflow-hidden border border-input bg-white shadow-2xs focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
            <span className="px-3.5 py-2 bg-muted text-foreground text-xs font-medium border-r border-border select-none">
              {form.tax_salary_currency || "USD"}
            </span>
            <input
              type="number"
              step="0.01"
              value={form.tax_salary ?? ""}
              onChange={(e) => onChange("tax_salary", e.target.value)}
              placeholder={$ui("Tax Salary")}
              className="flex-1 px-3.5 py-2 text-xs text-foreground placeholder-slate-400 focus:outline-none bg-white"
            />
            <span className="px-3.5 py-2 bg-muted text-foreground text-xs font-medium border-l border-border select-none">
              {form.tax_salary_frequency || $ui("Monthly")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
