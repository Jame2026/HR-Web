import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { PersonalSectionProps } from "./types";
import type { EmployeeEmploymentHistoryItem } from "../../../types";
import { PersonalEmploymentRow } from "./PersonalEmploymentRow";

export const PersonalEmploymentSection = memo(function PersonalEmploymentSection({
  form,
  onChange,
}: PersonalSectionProps) {
  const $ui = useAppUiText();
  const handleAdd = () => {
    const current = form.employment_history || [];
    onChange("employment_history", [
      ...current,
      {
        company_name: "",
        start_date: "",
        end_date: "",
        designation: "",
        supervisor_name: "",
        supervisor_phone_number: "",
        remark: "",
        rate: "",
        reason_for_leaving: "",
      },
    ]);
  };

  const handleUpdate = (idx: number, updatedItem: EmployeeEmploymentHistoryItem) => {
    const updated = [...(form.employment_history || [])];
    updated[idx] = updatedItem;
    onChange("employment_history", updated);
  };

  const handleRemove = (idx: number) => {
    const updated = [...(form.employment_history || [])];
    updated.splice(idx, 1);
    onChange("employment_history", updated);
  };

  return (
    <div className="pt-6 border-t border-border w-full">
      <div className="flex items-center justify-between mb-2.5">
        <h3 className="text-xs font-black text-primary uppercase tracking-wider">{$ui("Employment History Info")}</h3>
        <button
          type="button"
          onClick={handleAdd}
          className="w-7 h-7 rounded-none border border-sky-400 text-sky-600 hover:bg-sky-50 flex items-center justify-center text-base transition-colors cursor-pointer"
          title={$ui("Add Employment History")}
        >
          <i className="ri-add-line" />
        </button>
      </div>

      <div className="space-y-4">
            {form.employment_history && form.employment_history.length > 0 ? (
              form.employment_history.map((emp, idx) => (
                <PersonalEmploymentRow
                  key={idx}
                  emp={emp}
                  idx={idx}
                  onUpdate={handleUpdate}
                  onRemove={handleRemove}
                />
              ))
            ) : (
              <div className="flex items-center justify-between gap-4 rounded-none border border-dashed border-border bg-muted px-5 py-6 text-sm text-muted-foreground"><span>{$ui("Empty Employment Histories")}</span><div>
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="w-5 h-5 mx-auto rounded-none border border-sky-400 text-sky-500 hover:bg-sky-50 flex items-center justify-center text-xs cursor-pointer"
                    title={$ui("Add Employment History")}
                  >
                    <i className="ri-add-line" />
                  </button>
                </div></div>
            )}
          </div>
    </div>
  );
});
