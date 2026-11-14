import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ExitFormState } from "../../types";
import { CONTRACT_TYPE_OPTIONS } from "../../constants";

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
    <div className="space-y-4 pt-2">
      <div className="text-xs font-black tracking-wider text-sky-600 uppercase border-b border-border pb-1.5">{$ui("Contract Info")}</div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2 md:gap-4 items-center">
        <label className="text-xs font-bold text-foreground">{$ui("Contracts")}<span className="text-rose-500">*</span>
        </label>
        <div className="md:col-span-3 relative">
          <select
            required
            value={form.contract_type}
            onChange={(e) => onChange("contract_type", e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-input text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer appearance-none pr-8"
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
      </div>
    </div>
  );
});
