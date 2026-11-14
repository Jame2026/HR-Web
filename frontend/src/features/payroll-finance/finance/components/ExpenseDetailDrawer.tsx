import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Expense, ExpenseStatus } from "../types";
import { STATUS_CONFIG } from "../constants";

interface ExpenseDetailDrawerProps {
  selectedExpense: Expense | null;
  canManage: boolean;
  onClose: () => void;
  onUpdateStatus: (id: string, status: ExpenseStatus) => void;
  onOpenEditModal: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
}

export const ExpenseDetailDrawer = memo(function ExpenseDetailDrawer({
  selectedExpense,
  canManage,
  onClose,
  onUpdateStatus,
  onOpenEditModal,
  onDeleteExpense,
}: ExpenseDetailDrawerProps) {
  const $ui = useAppUiText();
  if (!selectedExpense) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />
      <div className="relative w-full sm:w-[440px] bg-white h-full overflow-y-auto shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
        <div>
          <div className="p-6 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-foreground">{$ui("Expense Transaction Details")}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {$ui(new Date(selectedExpense.date + "T00:00:00").toLocaleDateString(getUiLocale("en-US"), {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                }))}
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
            >
              <i className="ri-close-line text-lg" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            {/* Amount Highlight Card */}
            <div className="p-5 bg-gradient-to-r from-primary to-[#17254E] rounded-3xl text-white shadow-md">
              <span className="text-[10px] font-bold text-white/70 uppercase tracking-wider block">{$ui("Expenditure Amount")}</span>
              <p className="text-3xl font-black text-white mt-1">
                ${$ui(Number(selectedExpense.amount).toLocaleString())}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs font-semibold text-white/80">{selectedExpense.category}</span>
                <span>·</span>
                <span className="text-xs text-white/70">{selectedExpense.branches?.name || $ui("HQ")}</span>
              </div>
            </div>

            {/* Status Badge */}
            <div>
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Approval & Payment Status")}</span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                  STATUS_CONFIG[selectedExpense.status]?.bg
                } ${STATUS_CONFIG[selectedExpense.status]?.text} border ${
                  STATUS_CONFIG[selectedExpense.status]?.border
                }`}
              >
                <i className={STATUS_CONFIG[selectedExpense.status]?.icon} />
                {$ui(STATUS_CONFIG[selectedExpense.status]?.label)}
              </span>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-3.5 bg-muted rounded-2xl border border-border">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Submitted By")}</span>
                <p className="text-xs font-bold text-foreground mt-1">
                  {selectedExpense.submitted_by || $ui("Finance Team")}
                </p>
              </div>

              <div className="p-3.5 bg-muted rounded-2xl border border-border">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Branch Allocation")}</span>
                <p className="text-xs font-bold text-foreground mt-1">
                  {selectedExpense.branches?.name || $ui("General HQ")}
                </p>
              </div>
            </div>

            {/* Description */}
            {selectedExpense.description && (
              <div>
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Description & Invoicing Notes")}</span>
                <p className="text-xs text-foreground bg-muted rounded-2xl p-3.5 border border-border leading-relaxed">
                  {selectedExpense.description}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Drawer Actions */}
        <div className="p-6 border-t border-border flex items-center justify-between gap-3">
          {canManage && selectedExpense.status === "pending" && (
            <>
              <button
                onClick={() => onUpdateStatus(selectedExpense.id, "approved")}
                className="flex-1 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
              >{$ui("Approve Expense")}</button>
              <button
                onClick={() => onUpdateStatus(selectedExpense.id, "rejected")}
                className="flex-1 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >{$ui("Reject")}</button>
            </>
          )}

          {canManage && selectedExpense.status === "approved" && (
            <button
              onClick={() => onUpdateStatus(selectedExpense.id, "paid")}
              className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
            >{$ui("Mark as Paid / Disbursed")}</button>
          )}

          {canManage && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onOpenEditModal(selectedExpense)}
                className="p-2.5 text-foreground hover:bg-accent rounded-xl border border-border transition-colors cursor-pointer"
                title={$ui("Edit Record")}
              >
                <i className="ri-edit-line text-sm" />
              </button>

              <button
                onClick={() => onDeleteExpense(selectedExpense)}
                className="p-2.5 text-rose-600 hover:bg-rose-50 rounded-xl border border-rose-200 transition-colors cursor-pointer"
                title={$ui("Delete Record")}
              >
                <i className="ri-delete-bin-line text-sm" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
