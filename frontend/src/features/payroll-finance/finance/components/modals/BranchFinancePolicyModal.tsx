import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect, memo } from "react";
import type { BranchFinancePolicy } from "../../types";

interface BranchFinancePolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  policy: BranchFinancePolicy | null;
  branchName?: string;
  isSuperAdmin: boolean;
  canManage: boolean;
  saving: boolean;
  onSave: (policyUpdates: Partial<BranchFinancePolicy>) => void;
}

export const BranchFinancePolicyModal = memo(function BranchFinancePolicyModal({
  isOpen,
  onClose,
  policy,
  branchName,
  saving,
  onSave,
}: BranchFinancePolicyModalProps) {
  const $ui = useAppUiText();
  const [form, setForm] = useState<Partial<BranchFinancePolicy>>({});

  useEffect(() => {
    if (policy) {
      setForm({ ...policy });
    }
  }, [policy]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/50 backdrop-blur-xs overflow-y-auto no-scrollbar"
      onClick={() => !saving && onClose()}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-xl shadow-2xl border border-border overflow-hidden flex flex-col animate-in zoom-in-95 duration-150 max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-border bg-gradient-to-r from-slate-50 via-gray-50/50 to-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl shrink-0 shadow-xs">
              <i className="ri-shield-keyhole-line" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-foreground tracking-tight">{$ui("Branch Financial & Expense Policy")}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {branchName ? $ui("Budget limits & claim thresholds for {{value0}}", { value0: (branchName) }) : $ui("Branch-isolated finance governance")}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Security Shield Banner */}
        <div className="mx-6 mt-4 p-3.5 bg-teal-50/80 border border-teal-200/80 rounded-2xl flex items-start gap-3 text-xs">
          <i className="ri-lock-2-line text-teal-700 text-base mt-0.5 shrink-0" />
          <div>
            <p className="font-bold text-teal-900">{$ui("Partner Branch Financial Confidentiality")}</p>
            <p className="text-teal-700/90 mt-0.5 leading-relaxed text-[11px]">{$ui("Operating budgets, expense approval thresholds, and reimbursement rules are isolated and managed exclusively by your branch leadership.")}</p>
          </div>
        </div>

        {/* Body Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-foreground mb-1">{$ui("Monthly Operating Budget ($)")}</label>
              <input
                type="number"
                min="0"
                value={form.monthly_budget_limit ?? 50000}
                onChange={(e) => setForm({ ...form, monthly_budget_limit: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl font-bold text-foreground focus:outline-none focus:border-primary"
              />
              <span className="text-[10px] text-muted-foreground mt-0.5 block">{$ui("Branch ceiling limit")}</span>
            </div>

            <div>
              <label className="block font-bold text-foreground mb-1">{$ui("Currency")}</label>
              <input
                type="text"
                value={form.currency || "USD"}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                placeholder={$ui("e.g. USD, EUR, KHR")}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl font-semibold text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-foreground mb-1">{$ui("Auto-Approval Threshold ($)")}</label>
              <input
                type="number"
                min="0"
                value={form.auto_approve_threshold ?? 100}
                onChange={(e) => setForm({ ...form, auto_approve_threshold: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl font-bold text-foreground focus:outline-none focus:border-primary"
              />
              <span className="text-[10px] text-muted-foreground mt-0.5 block">{$ui("Claims below this auto-clear")}</span>
            </div>

            <div>
              <label className="block font-bold text-foreground mb-1">{$ui("Receipt Required Above ($)")}</label>
              <input
                type="number"
                min="0"
                value={form.receipt_required_above ?? 25}
                onChange={(e) => setForm({ ...form, receipt_required_above: parseFloat(e.target.value) || 0 })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl font-bold text-foreground focus:outline-none focus:border-primary"
              />
              <span className="text-[10px] text-muted-foreground mt-0.5 block">{$ui("Mandatory invoice attachment")}</span>
            </div>
          </div>

          <div>
            <label className="block font-bold text-foreground mb-1">{$ui("2-Tier Executive Approval Above ($)")}</label>
            <input
              type="number"
              min="0"
              value={form.require_two_approvers_above ?? 500}
              onChange={(e) => setForm({ ...form, require_two_approvers_above: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl font-bold text-foreground focus:outline-none focus:border-primary"
            />
            <span className="text-[10px] text-muted-foreground mt-0.5 block">{$ui("High-value expenses require Branch Director sign-off")}</span>
          </div>

          <div>
            <label className="block font-bold text-foreground mb-1">{$ui("Branch Finance Bylaws / Policy Notes")}</label>
            <textarea
              rows={3}
              value={form.policy_notes || ""}
              onChange={(e) => setForm({ ...form, policy_notes: e.target.value })}
              placeholder={$ui("Internal branch spending limits, eligible travel vendors, or reimbursement cycles...")}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl font-semibold text-foreground hover:bg-accent disabled:opacity-50 cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-[#1F336A] disabled:opacity-50 transition-all cursor-pointer flex items-center gap-1.5"
            >
              {saving && <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />}{$ui("Save Finance Policy")}</button>
          </div>
        </form>
      </div>
    </div>
  );
});
