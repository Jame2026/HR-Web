import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import type { EmployeeLevel, EmployeeLevelFormState } from "../../types";

interface EmployeeLevelModalProps {
  isOpen: boolean;
  mode: "create" | "edit" | "view";
  employeeLevel: EmployeeLevel | null;
  saving: boolean;
  onClose: () => void;
  onSave: (form: EmployeeLevelFormState) => Promise<void>;
  onSwitchToEdit?: () => void;
}

export function EmployeeLevelModal({
  isOpen,
  mode,
  employeeLevel,
  saving,
  onClose,
  onSave,
  onSwitchToEdit,
}: EmployeeLevelModalProps) {
  const $ui = useAppUiText();
  const [form, setForm] = useState<EmployeeLevelFormState>({
    name: "",
    remark: "",
    status: "active",
  });

  useEffect(() => {
    if (employeeLevel) {
      setForm({
        name: employeeLevel.name || "",
        remark: employeeLevel.remark || "",
        status: (employeeLevel.status as "active" | "disabled") || "active",
      });
    } else {
      setForm({
        name: "",
        remark: "",
        status: "active",
      });
    }
  }, [employeeLevel, isOpen, mode]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave(form);
  };

  const isReadOnly = mode === "view";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-lg shadow-xl border border-border w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 pt-5 pb-3 border-b border-border flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#0088cc] uppercase tracking-wider">{$ui("Employee Level")}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground dark:hover:text-slate-300 p-1 cursor-pointer"
          >
            <i className="ri-close-line text-base" />
          </button>
        </div>

        {isReadOnly ? (
          /* READ-ONLY VIEW MODE */
          <div className="p-6 space-y-4 text-xs">
            <div className="flex items-center py-1">
              <span className="w-40 text-foreground font-normal">{$ui("Employee level name")}</span>
              <span className="text-foreground font-medium">
                {employeeLevel?.name || form.name || "—"}
              </span>
            </div>

            <div className="flex items-start py-1">
              <span className="w-40 text-foreground font-normal pt-0.5">{$ui("Remark")}</span>
              <span className="text-foreground font-normal whitespace-pre-wrap flex-1">
                {employeeLevel?.remark || form.remark || "—"}
              </span>
            </div>

            <div className="flex items-center py-1">
              <span className="w-40 text-foreground font-normal">{$ui("Status")}</span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                  employeeLevel?.status === "disabled"
                    ? "bg-[#f0ad4e] text-white"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400"
                }`}
              >
                {employeeLevel?.status === "disabled" ? $ui("Disabled") : $ui("Active")}
              </span>
            </div>

            {/* Bottom Actions for View Mode */}
            <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
              {onSwitchToEdit && (
                <button
                  type="button"
                  onClick={onSwitchToEdit}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#2b8de3] hover:bg-[#2272b8] text-white text-xs font-semibold rounded shadow-2xs cursor-pointer transition-colors"
                >
                  <i className="ri-edit-line text-xs" />
                  <span>{$ui("Edit")}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground text-xs font-medium rounded cursor-pointer transition-colors"
              >
                <span>{$ui("Close")}</span>
              </button>
            </div>
          </div>
        ) : (
          /* CREATE / EDIT FORM MODE */
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Employee level name */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
              <label className="w-full sm:w-36 text-foreground font-normal">{$ui("Employee level name")}<span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={$ui("Employee level name")}
                className="flex-1 px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
              />
            </div>

            {/* Remark */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-2 text-xs">
              <label className="w-full sm:w-36 text-foreground font-normal pt-1.5">{$ui("Remark")}</label>
              <textarea
                rows={3}
                value={form.remark}
                onChange={(e) => setForm((prev) => ({ ...prev, remark: e.target.value }))}
                placeholder={$ui("Remark")}
                className="flex-1 px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3] resize-none"
              />
            </div>

            {/* Bottom Actions matching screenshot: [ Done ] [ Cancel ] */}
            <div className="flex items-center justify-end gap-2 pt-4 border-t border-border">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#2b8de3] hover:bg-[#2272b8] text-white text-xs font-semibold rounded shadow-2xs cursor-pointer transition-colors disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{$ui("Saving...")}</span>
                  </>
                ) : (
                  <>
                    <i className="ri-checkbox-circle-line text-sm" />
                    <span>{$ui("Done")}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-white border border-input hover:bg-accent text-foreground text-xs font-medium rounded shadow-2xs cursor-pointer transition-colors"
              >
                <i className="ri-close-line text-sm" />
                <span>{$ui("Cancel")}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
