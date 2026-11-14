import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useEffect } from "react";
import type { BenefitPlan, PlanFormState } from "../types";
import { PLAN_TYPE_CONFIG } from "../constants";

const VALID_TYPES = Object.keys(PLAN_TYPE_CONFIG);

interface PlanFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingPlan: BenefitPlan | null;
  planForm: PlanFormState;
  setPlanForm: React.Dispatch<React.SetStateAction<PlanFormState>>;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const PlanFormModal = memo(function PlanFormModal({
  isOpen,
  onClose,
  editingPlan,
  planForm,
  setPlanForm,
  saving,
  onSubmit,
}: PlanFormModalProps) {
  const $ui = useAppUiText();
  // Reset stale type if it's no longer valid
  useEffect(() => {
    if (isOpen && !VALID_TYPES.includes(planForm.type)) {
      setPlanForm((prev) => ({ ...prev, type: "health" }));
    }
  }, [isOpen, planForm.type, setPlanForm]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/40 backdrop-blur-xs overflow-y-auto no-scrollbar"
      onClick={() => !saving && onClose()}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-lg shadow-2xl border border-border overflow-hidden flex flex-col animate-in zoom-in-95 duration-150 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
              <i className={editingPlan ? "ri-edit-line" : "ri-heart-pulse-line"} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-foreground">
                {editingPlan ? $ui("Edit Benefit Program") : $ui("Create Benefit Program")}
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {editingPlan ? $ui("Modify policy terms, rates, and coverage limits") : $ui("Register new company health or perk policy")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Plan Name")}<span className="text-rose-500">*</span>
            </label>
            <input
              required
              value={planForm.name}
              onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
              placeholder={$ui("e.g. Executive Platinum Healthcare Plan")}
              className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Provider Organization")}<span className="text-rose-500">*</span>
              </label>
              <input
                required
                value={planForm.provider}
                onChange={(e) => setPlanForm({ ...planForm, provider: e.target.value })}
                placeholder={$ui("e.g. Forte Insurance")}
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-semibold text-foreground focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Category Type")}<span className="text-rose-500">*</span>
              </label>
              <select
                value={planForm.type}
                onChange={(e) => setPlanForm({ ...planForm, type: e.target.value })}
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
              >
                {Object.keys(PLAN_TYPE_CONFIG).map((t) => (
                  <option key={t} value={t}>{$ui(PLAN_TYPE_CONFIG[t].label)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Coverage ($)")}<span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                required
                value={planForm.coverage_amount}
                onChange={(e) => setPlanForm({ ...planForm, coverage_amount: e.target.value })}
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Cost/Mo ($)")}<span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                required
                value={planForm.employee_contribution}
                onChange={(e) => setPlanForm({ ...planForm, employee_contribution: e.target.value })}
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Eligible Count")}<span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                required
                value={planForm.eligible_count}
                onChange={(e) => setPlanForm({ ...planForm, eligible_count: e.target.value })}
                className="w-full px-3.5 py-2 bg-muted border border-border rounded-xl text-xs font-bold text-foreground focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Program Summary & Scope")}</label>
            <textarea
              rows={3}
              value={planForm.description}
              onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
              placeholder={$ui("Outline health plan coverage, exclusions, deductibles, or policy notes...")}
              className="w-full p-3 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-sans"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={saving || !planForm.name.trim()}
              className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? $ui("Saving Plan...") : editingPlan ? $ui("Save Changes") : $ui("Create Plan")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
