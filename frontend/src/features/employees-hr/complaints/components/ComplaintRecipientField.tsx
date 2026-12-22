import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ComplaintFormState } from "../types";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { SearchableSelect } from "@/components/SearchableSelect";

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
  const targetOptions = (currentCategory === "Department" ? buDepartments : buDivisions).map((item) => ({
    value: item,
    label: item,
  }));

  return (
    <FieldRow label="Complaint/Suggestion To" required className="sm:items-start">
      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="w-full sm:w-44 shrink-0">
            <SearchableSelect
              portalled
              value={currentCategory}
              onChange={(val) => onCategoryChange(val)}
              placeholder={$ui("Select category")}
              searchPlaceholder={$ui("Search...")}
              options={[
                { value: "Division", label: $ui("Division") },
                { value: "Department", label: $ui("Department") },
              ]}
              buttonClassName="h-[36px] !rounded-[6px] !text-sm !border-slate-200 dark:!border-border !bg-muted/40"
            />
          </div>

          <div className="flex-1 min-w-0">
            <SearchableSelect
              portalled
              value={form.target_to}
              onChange={(val) => updateField("target_to", val)}
              placeholder={
                currentCategory === "Department"
                  ? $ui("Select Department")
                  : $ui("Select Division")
              }
              searchPlaceholder={
                currentCategory === "Department"
                  ? $ui("Search department...")
                  : $ui("Search division...")
              }
              options={targetOptions}
              buttonClassName="h-[36px] !rounded-[6px] !text-sm !border-slate-200 dark:!border-border !bg-white dark:!bg-background"
            />
          </div>
        </div>

        <label htmlFor="show_identity_check" className="inline-flex items-center gap-2 text-sm text-foreground select-none cursor-pointer">
          <input
            type="checkbox"
            id="show_identity_check"
            checked={form.show_identity ?? true}
            onChange={(e) => updateField("show_identity", e.target.checked)}
            className="h-4 w-4 rounded border border-input bg-white dark:bg-background accent-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          />
          <span>{$ui("Show Identity")}</span>
        </label>
      </div>
    </FieldRow>
  );
});
