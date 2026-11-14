import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { PayrollForm, PayrollRecord, Employee } from "../../types";
import { EmployeeSearchSelect } from "@/features/employees-hr";
import { RecordModalSalaryFields } from "./RecordModalSalaryFields";

interface RecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordToEdit: PayrollRecord | null;
  form: PayrollForm;
  setForm: React.Dispatch<React.SetStateAction<PayrollForm>>;
  employees: Employee[];
  saving: boolean;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export const RecordModal = memo(function RecordModal({
  isOpen,
  onClose,
  recordToEdit,
  form,
  setForm,
  employees,
  saving,
  onSubmit,
}: RecordModalProps) {
  const $ui = useAppUiText();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-extrabold text-foreground">
              {recordToEdit ? $ui("Edit Payroll Entry") : $ui("Add Payroll Record")}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Enter compensation breakdown, additions, and withholdings")}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {!recordToEdit ? (
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Select Employee *")}</label>
              <EmployeeSearchSelect
                employees={employees}
                value={form.employee_id}
                onChange={(id) => setForm({ ...form, employee_id: id })}
                placeholder={$ui("Search by name, role, or department...")}
              />
            </div>
          ) : (
            <div className="p-3 bg-muted rounded-2xl border border-border">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider block">{$ui("Employee")}</span>
              <span className="font-extrabold text-xs text-foreground">
                {recordToEdit.employees
                  ? $ui("{{value0}} {{value1}}", { value0: (recordToEdit.employees.last_name), value1: (recordToEdit.employees.first_name) })
                  : $ui("Employee")}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Month Period *")}</label>
              <input
                type="month"
                required
                value={form.month}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Payment Status *")}</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="processed">{$ui("Processed")}</option>
                <option value="paid">{$ui("Paid")}</option>
                <option value="pending">{$ui("Pending")}</option>
              </select>
            </div>
          </div>

          <RecordModalSalaryFields form={form} setForm={setForm} />

          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground dark:hover:text-white hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={saving || !form.employee_id}
              className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {saving ? $ui("Saving...") : recordToEdit ? $ui("Save Changes") : $ui("Create Record")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
