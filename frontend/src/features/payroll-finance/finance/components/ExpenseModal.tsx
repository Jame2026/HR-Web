import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Branch, Expense, ExpenseFormState } from "../types";
import { CATEGORIES } from "../constants";

interface ExpenseModalProps {
  isOpen: boolean;
  editingExpense: Expense | null;
  form: ExpenseFormState;
  setForm: React.Dispatch<React.SetStateAction<ExpenseFormState>>;
  branches: Branch[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const ExpenseModal = memo(function ExpenseModal({
  isOpen,
  editingExpense,
  form,
  setForm,
  branches,
  saving,
  onClose,
  onSubmit,
}: ExpenseModalProps) {
  const $ui = useAppUiText();
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/40 backdrop-blur-xs overflow-y-auto no-scrollbar"
      onClick={() => !saving && onClose()}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-border overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-border bg-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
              <i className={editingExpense ? "ri-edit-line" : "ri-wallet-3-line"} />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">
                {editingExpense ? $ui("Edit Expense Record") : $ui("Record New Expense")}
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {editingExpense ? $ui("Modify transaction details") : $ui("Submit operational expense for review")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent flex items-center justify-center transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Category")}<span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
              >
                {CATEGORIES.filter((c) => c !== "All Categories").map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Amount ($)")}<span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Transaction Date")}<span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Branch Allocation")}</label>
              <select
                value={form.branch_id}
                onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="">{$ui("General HQ / Unassigned")}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Submitted By")}</label>
            <input
              type="text"
              value={form.submitted_by}
              onChange={(e) => setForm({ ...form, submitted_by: e.target.value })}
              className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary"
              placeholder={$ui("Your Name or Department")}
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Description / Invoicing Notes")}</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={$ui("Invoice number, vendor name, or expense justification...")}
              className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-medium text-foreground focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={saving || !form.category || !form.amount || !form.date}
              className="px-5 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer disabled:opacity-50"
            >
              {saving ? $ui("Saving...") : editingExpense ? $ui("Save Changes") : $ui("Submit Expense")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
