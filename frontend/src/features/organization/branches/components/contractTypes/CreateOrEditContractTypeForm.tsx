import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import { FormRow } from "../profile/FormRow";
import type { ContractType, ContractTypeFormState } from "../../types";

interface CreateOrEditContractTypeFormProps {
  editingContractType: ContractType | null;
  isReadOnly?: boolean;
  saving: boolean;
  onBack: () => void;
  onSave: (form: ContractTypeFormState) => Promise<void>;
  onSwitchToEdit?: () => void;
}

export function CreateOrEditContractTypeForm({
  editingContractType,
  isReadOnly = false,
  saving,
  onBack,
  onSave,
  onSwitchToEdit,
}: CreateOrEditContractTypeFormProps) {
  const $ui = useAppUiText();
  const [form, setForm] = useState<ContractTypeFormState>(() => ({
    name: editingContractType?.name || "",
    term: (editingContractType?.term as "None" | "Probation" | "FDC" | "UDC") || "None",
    period_months: editingContractType?.period_months ? String(editingContractType.period_months) : "",
    alert_days_before: editingContractType?.alert_days_before != null ? String(editingContractType.alert_days_before) : "30",
    status: (editingContractType?.status as "active" | "disabled") || "active",
  }));

  useEffect(() => {
    if (editingContractType) {
      setForm({
        name: editingContractType.name || "",
        term: (editingContractType.term as "None" | "Probation" | "FDC" | "UDC") || "None",
        period_months: editingContractType.period_months ? String(editingContractType.period_months) : "",
        alert_days_before: editingContractType.alert_days_before != null ? String(editingContractType.alert_days_before) : "30",
        status: (editingContractType.status as "active" | "disabled") || "active",
      });
    }
  }, [editingContractType]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave(form);
  };

  const title = isReadOnly
    ? `View Contract Type: ${editingContractType?.name || "Contract Type"}`
    : editingContractType
    ? "Edit Contract Type"
    : "Create Contract Type";

  return (
    <div className="bg-white rounded-xl border border-border shadow-2xs overflow-hidden">
      {/* Top Header Bar */}
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <h2 className="text-base font-medium text-foreground">
          {title}
        </h2>
        <div className="flex items-center gap-2">
          {isReadOnly && onSwitchToEdit && (
            <button
              type="button"
              onClick={onSwitchToEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#2b8de3] hover:bg-[#2272b8] text-white text-xs font-medium rounded shadow-2xs cursor-pointer transition-colors"
            >
              <i className="ri-edit-line text-xs" />
              <span>{$ui("Edit Contract Type")}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-medium rounded shadow-2xs cursor-pointer transition-colors"
          >
            <i className="ri-arrow-left-line text-xs" />
            <span>{$ui("Back")}</span>
          </button>
        </div>
      </div>

      {isReadOnly ? (
        /* READ-ONLY VIEW MODE */
        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <h3 className="text-xs font-bold text-[#0088cc] uppercase tracking-wider pb-2 border-b border-border mb-4">{$ui("Contract Type Info")}</h3>
            <div className="space-y-3 text-xs">
              <div className="flex items-center py-1">
                <span className="w-48 sm:w-64 text-foreground font-normal">{$ui("Name")}</span>
                <span className="text-foreground font-medium">
                  {editingContractType?.name || form.name || "—"}
                </span>
              </div>

              <div className="flex items-center py-1">
                <span className="w-48 sm:w-64 text-foreground font-normal">{$ui("Term")}</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-foreground font-normal">
                    {editingContractType?.term || form.term}
                  </span>
                  {editingContractType?.period_months && (
                    <span className="text-muted-foreground">{$ui("(Period:")}{editingContractType.period_months}{$ui("Month(s))")}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center py-1">
                <span className="w-48 sm:w-64 text-foreground font-normal">{$ui("Alert")}</span>
                <span className="text-foreground font-normal">
                  {editingContractType?.alert_days_before ?? form.alert_days_before}{$ui("days before ending this contract type.")}</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* CREATE / EDIT FORM MODE */
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          {/* CONTRACT TYPE INFO */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#0088cc] uppercase tracking-wider mb-3">{$ui("Contract Type Info")}</h3>

            {/* Name */}
            <FormRow label={$ui("Name")} required>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={$ui("Name")}
                className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
              />
            </FormRow>

            {/* Term Radio Buttons */}
            <FormRow label={$ui("Term")} required>
              <div className="flex items-center gap-6 text-xs text-foreground">
                {(["None", "Probation", "FDC", "UDC"] as const).map((t) => (
                  <label key={t} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="term"
                      value={t}
                      checked={form.term === t}
                      onChange={() => setForm((prev) => ({ ...prev, term: t }))}
                      className="w-3.5 h-3.5 text-[#2b8de3] focus:ring-[#2b8de3] cursor-pointer"
                    />
                    <span>{t}</span>
                  </label>
                ))}
              </div>
            </FormRow>

            {/* Period Months (shown when Probation or FDC is selected) */}
            {(form.term === "FDC" || form.term === "Probation") && (
              <FormRow label={$ui("Period (Months)")}>
                <div className="flex items-center gap-2 max-w-xs">
                  <input
                    type="number"
                    min="1"
                    value={form.period_months}
                    onChange={(e) => setForm((prev) => ({ ...prev, period_months: e.target.value }))}
                    placeholder={form.term === "Probation" ? "3" : "12"}
                    className="w-24 px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
                  />
                  <span className="text-xs text-muted-foreground">{$ui("Month(s)")}</span>
                </div>
              </FormRow>
            )}

            {/* Alert */}
            <FormRow label={$ui("Alert")}>
              <div className="flex items-center gap-2 text-xs text-foreground">
                <input
                  type="number"
                  min="0"
                  value={form.alert_days_before}
                  onChange={(e) => setForm((prev) => ({ ...prev, alert_days_before: e.target.value }))}
                  className="w-20 px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3] text-center"
                />
                <span>{$ui("days before ending this contract type.")}</span>
              </div>
            </FormRow>
          </div>

          {/* Bottom Action Buttons */}
          <div className="flex items-center gap-3 pt-6 border-t border-border">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2b8de3] hover:bg-[#2272b8] text-white text-xs font-semibold rounded shadow-2xs cursor-pointer transition-colors disabled:opacity-60"
            >
              {saving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{$ui("Saving...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-save-line text-sm" />
                  <span>{$ui("Save")}</span>
                  <i className="ri-arrow-down-s-line text-xs" />
                </>
              )}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-semibold rounded shadow-2xs cursor-pointer transition-colors"
            >
              <i className="ri-close-line text-sm" />
              <span>{$ui("Discard")}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
