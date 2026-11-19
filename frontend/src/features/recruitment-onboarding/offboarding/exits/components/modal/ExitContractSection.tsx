import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ExitFormState } from "../../types";
import { CONTRACT_TYPE_OPTIONS } from "../../constants";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface ExitContractSectionProps {
  form: ExitFormState;
  onChange: (field: keyof ExitFormState, value: any) => void;
}

export const ExitContractSection = memo(function ExitContractSection({
  form,
  onChange,
}: ExitContractSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
      <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">{$ui("CONTRACT INFO")}</h3>

      <div className="space-y-[14px]">
        <FieldRow label={$ui("Contracts")} required>
          <div className="relative">
            <select
              required
              value={form.contract_type}
              onChange={(e) => onChange("contract_type", e.target.value)}
              className="w-full h-[36px] px-3.5 rounded-[6px] bg-white border border-slate-200 dark:border-border text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer appearance-none pr-8"
            >
              <option value="">{$ui("Contracts")}</option>
              {CONTRACT_TYPE_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <i className="ri-arrow-down-s-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none" />
          </div>
        </FieldRow>
      </div>
    </div>
  );
});
