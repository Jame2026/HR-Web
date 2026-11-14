import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MovementFormValues } from "./MovementFormFields";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface Props {
  values: MovementFormValues;
  onChange: (field: keyof MovementFormValues, val: string) => void;
}

export const MovementContractSalaryFields: React.FC<Props> = ({ values, onChange }) => {
  const $ui = useAppUiText();
  return (
    <>
      {/* Contract Type & Period */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label className="block font-semibold text-foreground mb-1">{$ui("Contract Type")}</label>
          <input
            type="text"
            value={values.contractType}
            onChange={(e) => onChange("contractType", e.target.value)}
            placeholder={$ui("Standard Contract, UDC, FDC")}
            className="w-full px-3 py-2 border rounded-md border-input dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block font-semibold text-foreground mb-1">{$ui("Contract Start Date")}</label>
          <DatePickerDMY
            value={values.contractStartDate}
            onChange={(val) => onChange("contractStartDate", val)}
            className="w-full px-3 py-2 border rounded-md border-input dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block font-semibold text-foreground mb-1">{$ui("Contract End Date")}</label>
          <DatePickerDMY
            value={values.contractEndDate}
            onChange={(val) => onChange("contractEndDate", val)}
            className="w-full px-3 py-2 border rounded-md border-input dark:bg-slate-800 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Salary & Salary After Probation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block font-semibold text-foreground mb-1">{$ui("Salary ($)")}</label>
          <div>
            <input
              type="number"
              step="0.01"
              value={values.salary}
              onChange={(e) => onChange("salary", e.target.value)}
              placeholder="0.00"
              className="flex-1 px-3 py-2 border rounded-md border-input dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
        <div>
          <label className="block font-semibold text-foreground mb-1">{$ui("Salary After Probation ($)")}</label>
          <div>
            <input
              type="number"
              step="0.01"
              value={values.salaryAfter}
              onChange={(e) => onChange("salaryAfter", e.target.value)}
              placeholder="0.00"
              className="flex-1 px-3 py-2 border rounded-md border-input dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
      </div>
    </>
  );
};
