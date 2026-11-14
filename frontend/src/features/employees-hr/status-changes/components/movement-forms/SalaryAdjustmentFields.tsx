import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { SALARY_ADJUSTMENT_REASONS } from "../../constants";

interface Props {
  adjustmentType: string;
  onAdjustmentTypeChange: (val: string) => void;
  currentSalary: string;
  onCurrentSalaryChange: (val: string) => void;
  newSalary: string;
  onNewSalaryChange: (val: string) => void;
  currency: string;
}

export const SalaryAdjustmentFields: React.FC<Props> = ({
  adjustmentType,
  onAdjustmentTypeChange,
  currentSalary,
  onCurrentSalaryChange,
  newSalary,
  onNewSalaryChange,
  currency,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Adjustment Reason")}</label>
        <select
          value={adjustmentType}
          onChange={(e) => onAdjustmentTypeChange(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        >
          {SALARY_ADJUSTMENT_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("Current Base Salary")}</label>
        <input
          type="number"
          value={currentSalary}
          onChange={(e) => onCurrentSalaryChange(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-foreground mb-1">{$ui("New Base Salary (")}{currency}) <span className="text-rose-500">*</span>
        </label>
        <input
          type="number"
          required
          value={newSalary}
          onChange={(e) => onNewSalaryChange(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-white text-foreground font-bold"
        />
      </div>
    </div>
  );
};
