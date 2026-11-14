import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { PayrollForm } from "../../types";

interface RecordModalSalaryFieldsProps {
  form: PayrollForm;
  setForm: React.Dispatch<React.SetStateAction<PayrollForm>>;
}

export const RecordModalSalaryFields = memo(function RecordModalSalaryFields({
  form,
  setForm,
}: RecordModalSalaryFieldsProps) {
  const $ui = useAppUiText();
  const calculatedNet =
    Number(form.base_salary || 0) + Number(form.bonus || 0) - Number(form.deductions || 0);

  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Base Salary ($) *")}</label>
          <input
            type="number"
            min="0"
            step="50"
            required
            value={form.base_salary}
            onChange={(e) => setForm({ ...form, base_salary: Number(e.target.value) })}
            className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Bonuses ($)")}</label>
          <input
            type="number"
            min="0"
            step="25"
            value={form.bonus}
            onChange={(e) => setForm({ ...form, bonus: Number(e.target.value) })}
            className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Deductions ($)")}</label>
          <input
            type="number"
            min="0"
            step="10"
            value={form.deductions}
            onChange={(e) => setForm({ ...form, deductions: Number(e.target.value) })}
            className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      <div className="p-3 bg-primary/5 dark:bg-sky-400/10 rounded-2xl border border-primary/10 dark:border-sky-400/20 flex items-center justify-between">
        <span className="text-xs font-bold text-primary dark:text-sky-300">{$ui("Calculated Net Pay:")}</span>
        <span className="text-base font-black text-primary dark:text-sky-300">
          ${$ui(calculatedNet.toLocaleString())}
        </span>
      </div>
    </>
  );
});
