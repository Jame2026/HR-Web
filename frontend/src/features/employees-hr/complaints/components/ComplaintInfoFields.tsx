import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import type { ComplaintFormState } from "../types";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { ComplaintRecipientField } from "./ComplaintRecipientField";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { useComplaintOrgData } from "../hooks/useComplaintOrgData";

interface ComplaintInfoFieldsProps {
  form: ComplaintFormState;
  setForm: React.Dispatch<React.SetStateAction<ComplaintFormState>>;
  branchId?: string | null;
  branchName?: string | null;
}

const inputClass =
  "w-full h-[36px] px-3.5 rounded-[6px] bg-white dark:bg-background border border-slate-200 dark:border-border text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]";

export const ComplaintInfoFields = memo(function ComplaintInfoFields({
  form,
  setForm,
  branchId,
}: ComplaintInfoFieldsProps) {
  const $ui = useAppUiText();
  const { buDepartments, buDivisions } = useComplaintOrgData(branchId);

  const updateField = <K extends keyof ComplaintFormState>(field: K, value: ComplaintFormState[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCategoryChange = (cat: string) => {
    if (cat === "Department") {
      setForm((prev) => ({
        ...prev,
        target_category: "Department",
        target_to: buDepartments[0] || "",
        employee_id: "",
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        target_category: "Division",
        target_to: buDivisions[0] || "",
        employee_id: "",
      }));
    }
  };

  return (
    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
      <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">
        {$ui("COMPLAINT/SUGGESTION INFO")}
      </h3>

      <div className="space-y-[14px]">
        <FieldRow label="Filing Date" required>
          <DatePickerDMY
            required
            value={form.entry_date}
            onChange={(iso) => updateField("entry_date", iso)}
            className={inputClass}
          />
        </FieldRow>

        <ComplaintRecipientField
          form={form}
          updateField={updateField}
          buDivisions={buDivisions}
          buDepartments={buDepartments}
          onCategoryChange={handleCategoryChange}
        />

        <FieldRow label="Complaint/Suggestion Subject" required>
          <input
            type="text"
            required
            placeholder={$ui("Complaint/Suggestion Subject")}
            value={form.subject}
            onChange={(e) => updateField("subject", e.target.value)}
            className={inputClass}
          />
        </FieldRow>

        <FieldRow label="Complaint/Suggestion Detail" required>
          <textarea
            rows={1}
            required
            value={form.details}
            onChange={(e) => updateField("details", e.target.value)}
            placeholder={$ui("Provide detailed description...")}
            className="w-full h-[36px] min-h-[36px] px-3.5 py-1.5 rounded-[6px] bg-white dark:bg-background border border-slate-200 dark:border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] transition-all resize-y"
          />
        </FieldRow>

        <FieldRow label="Suggestion">
          <textarea
            rows={1}
            value={form.suggestion}
            onChange={(e) => updateField("suggestion", e.target.value)}
            placeholder={$ui("Provide constructive suggestions...")}
            className="w-full h-[36px] min-h-[36px] px-3.5 py-1.5 rounded-[6px] bg-white dark:bg-background border border-slate-200 dark:border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] transition-all resize-y"
          />
        </FieldRow>

        <FieldRow label="Remark">
          <textarea
            rows={1}
            placeholder={$ui("Remark")}
            value={form.remark}
            onChange={(e) => updateField("remark", e.target.value)}
            className="w-full h-[36px] min-h-[36px] px-3.5 py-1.5 rounded-[6px] bg-white dark:bg-background border border-slate-200 dark:border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] transition-all resize-y"
          />
        </FieldRow>
      </div>
    </div>
  );
});
