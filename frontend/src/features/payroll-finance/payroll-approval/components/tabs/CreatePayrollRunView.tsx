import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { CreatePayrollRunForm } from "../../types";
import { DEPARTMENTS } from "../../constants";

interface CreatePayrollRunViewProps {
  form: CreatePayrollRunForm;
  setForm: React.Dispatch<React.SetStateAction<CreatePayrollRunForm>>;
  creating: boolean;
  branchDepartments?: string[];
  onSubmit: (e: React.FormEvent) => Promise<void>;
  onCancel: () => void;
}

export const CreatePayrollRunView = memo(function CreatePayrollRunView({
  form,
  setForm,
  creating,
  branchDepartments,
  onSubmit,
  onCancel,
}: CreatePayrollRunViewProps) {
  const $ui = useAppUiText();
  const base = Number(form.total_base || 0);
  const bonus = Number(form.total_bonus || 0);
  const deductions = Number(form.total_deductions || 0);
  const calculatedNet = base + bonus - deductions;

  const availableDepts =
    branchDepartments && branchDepartments.length > 0
      ? branchDepartments
      : DEPARTMENTS.filter((d) => d !== "All Departments");

  return (
    <div className="bg-white rounded-3xl border border-border p-6 sm:p-8 shadow-2xs max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-border">
        <div>
          <h2 className="text-lg font-extrabold text-foreground">{$ui("Initiate New Department Payroll Batch")}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Submit a aggregated payroll run for multi-tier executive authorization.")}</p>
        </div>
        <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <i className="ri-add-circle-line text-xl" />
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        {/* Period & Department */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Payroll Period (Month) *")}</label>
            <input
              type="month"
              required
              value={form.period}
              onChange={(e) => setForm({ ...form, period: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Target Department *")}</label>
            <select
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground font-bold focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
            >
              {availableDepts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Employee Count & Total Base */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Employee Count *")}</label>
            <input
              type="number"
              min="1"
              required
              value={form.employee_count}
              onChange={(e) => setForm({ ...form, employee_count: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Total Base Salary ($) *")}</label>
            <input
              type="number"
              min="0"
              required
              value={form.total_base}
              onChange={(e) => setForm({ ...form, total_base: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Bonuses & Deductions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Total Bonuses & Additions ($)")}</label>
            <input
              type="number"
              min="0"
              value={form.total_bonus}
              onChange={(e) => setForm({ ...form, total_bonus: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Total Taxes & Deductions ($)")}</label>
            <input
              type="number"
              min="0"
              value={form.total_deductions}
              onChange={(e) => setForm({ ...form, total_deductions: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Estimated Net Pay Hero Banner */}
        <div className="p-4 bg-primary/5 rounded-2xl border border-primary/10 flex items-center justify-between">
          <span className="text-xs font-bold text-primary">{$ui("Total Calculated Net Batch Payout:")}</span>
          <span className="text-lg font-black text-primary">${$ui(calculatedNet.toLocaleString())}</span>
        </div>

        {/* Internal Notes */}
        <div>
          <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Batch Run Memo / Justifications")}</label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder={$ui("Add context on bonus criteria, overtime, or special adjustments...")}
            className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium resize-none"
          />
        </div>

        {/* Actions */}
        <div className="pt-4 flex items-center justify-end gap-3 border-t border-border">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="submit"
            disabled={creating}
            className="px-6 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {creating ? $ui("Submitting Queue...") : $ui("Submit for Approval")}
          </button>
        </div>
      </form>
    </div>
  );
});
