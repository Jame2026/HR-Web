import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ComplaintFormState } from "../types";

interface ComplaintRecipientFieldProps {
  form: ComplaintFormState;
  updateField: <K extends keyof ComplaintFormState>(field: K, value: ComplaintFormState[K]) => void;
  buDivisions: string[];
  buDepartments: string[];
  onCategoryChange: (cat: string) => void;
}

export const ComplaintRecipientField = memo(function ComplaintRecipientField({
  form,
  updateField,
  buDivisions,
  buDepartments,
  onCategoryChange,
}: ComplaintRecipientFieldProps) {
  const $ui = useAppUiText();
  const currentCategory = form.target_category === "Department" ? "Department" : "Division";

  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
      <label className="sm:w-52 text-xs font-semibold text-foreground sm:text-right sm:pt-2">{$ui("Complaint/Suggestion To")}<span className="text-rose-500">*</span>
      </label>
      <div className="flex-1 max-w-2xl">
        <div className="flex items-center border border-input rounded overflow-hidden bg-white focus-within:border-sky-500">
          <select
            value={currentCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="px-3 py-1.5 bg-muted border-r border-input text-xs text-foreground font-medium focus:outline-none cursor-pointer"
          >
            <option value="Division">{$ui("Division")}</option>
            <option value="Department">{$ui("Department")}</option>
          </select>

          {currentCategory === "Department" ? (
            <select
              required
              value={form.target_to}
              onChange={(e) => updateField("target_to", e.target.value)}
              className="flex-1 px-3 py-1.5 text-xs text-foreground bg-white focus:outline-none cursor-pointer"
            >
              <option value="">{$ui("-- Select Department --")}</option>
              {buDepartments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          ) : (
            <select
              required
              value={form.target_to}
              onChange={(e) => updateField("target_to", e.target.value)}
              className="flex-1 px-3 py-1.5 text-xs text-foreground bg-white focus:outline-none cursor-pointer"
            >
              <option value="">{$ui("-- Select Division from Org --")}</option>
              {buDivisions.map((div) => (
                <option key={div} value={div}>
                  {div}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Show Identity Checkbox */}
        <div className="mt-2.5 flex items-center gap-2">
          <input
            type="checkbox"
            id="show_identity_check"
            checked={form.show_identity ?? true}
            onChange={(e) => updateField("show_identity", e.target.checked)}
            className="h-3.5 w-3.5 rounded border-input text-sky-600 focus:ring-sky-500 cursor-pointer"
          />
          <label htmlFor="show_identity_check" className="text-xs text-foreground select-none cursor-pointer">{$ui("Show Identity")}</label>
        </div>
      </div>
    </div>
  );
});
