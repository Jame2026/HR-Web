import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect } from "react";
import { FormRow } from "../profile/FormRow";
import type { Division, DivisionFormState } from "../../types";
import type { HeadOfDivisionOption } from "../../hooks/useDivisions";

interface CreateOrEditDivisionFormProps {
  editingDivision: Division | null;
  employees: HeadOfDivisionOption[];
  isReadOnly?: boolean;
  saving: boolean;
  onBack: () => void;
  onSave: (form: DivisionFormState) => Promise<void>;
  onSwitchToEdit?: () => void;
}

export function CreateOrEditDivisionForm({
  editingDivision,
  employees,
  isReadOnly = false,
  saving,
  onBack,
  onSave,
  onSwitchToEdit,
}: CreateOrEditDivisionFormProps) {
  const $ui = useAppUiText();
  const [form, setForm] = useState<DivisionFormState>(() => ({
    name: editingDivision?.name || "",
    code: editingDivision?.code || "",
    head_of_division_id: editingDivision?.head_of_division_id || "",
    head_of_division_name: editingDivision?.head_of_division_name || "",
    status: (editingDivision?.status as "active" | "disabled") || "active",
  }));

  useEffect(() => {
    if (editingDivision) {
      setForm({
        name: editingDivision.name || "",
        code: editingDivision.code || "",
        head_of_division_id: editingDivision.head_of_division_id || "",
        head_of_division_name: editingDivision.head_of_division_name || "",
        status: (editingDivision.status as "active" | "disabled") || "active",
      });
    }
  }, [editingDivision]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave(form);
  };

  const title = isReadOnly
    ? `View Division: ${editingDivision?.name || "Division"}`
    : editingDivision
    ? "Edit Division"
    : "Create Division";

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
              <span>{$ui("Edit Division")}</span>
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
            <h3 className="text-xs font-bold text-[#0088cc] uppercase tracking-wider pb-2 border-b border-border mb-4">{$ui("Division Info")}</h3>
            <div className="space-y-3 text-xs">
              <div className="flex items-center py-1">
                <span className="w-48 sm:w-64 text-foreground font-normal">{$ui("Division Name")}</span>
                <span className="text-foreground font-bold uppercase">
                  {editingDivision?.name || form.name || "—"}
                </span>
              </div>
              <div className="flex items-center py-1">
                <span className="w-48 sm:w-64 text-foreground font-normal">{$ui("Head of Division")}</span>
                <span className="text-foreground font-normal">
                  {editingDivision?.head_of_division_name || form.head_of_division_name || "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* CREATE / EDIT FORM MODE */
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          {/* DIVISION INFO */}
          <div className="space-y-1">
            <h3 className="text-xs font-bold text-[#0088cc] uppercase tracking-wider mb-3">{$ui("Division Info")}</h3>

            {/* Division Name */}
            <FormRow label={$ui("Division Name")} required>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder={$ui("e.g. Commercial & Operations")}
                className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
              />
            </FormRow>

            {/* Head of Division */}
            <FormRow label={$ui("Head of Division")}>
              <input
                type="text"
                value={form.head_of_division_name || ""}
                onChange={(e) => {
                  const val = e.target.value;
                  const matched = employees.find(
                    (emp) => emp.name.toLowerCase().trim() === val.toLowerCase().trim()
                  );
                  setForm((prev) => ({
                    ...prev,
                    head_of_division_name: val,
                    head_of_division_id: matched ? matched.id : "",
                  }));
                }}
                placeholder={$ui("Head of Division name")}
                className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
              />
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
