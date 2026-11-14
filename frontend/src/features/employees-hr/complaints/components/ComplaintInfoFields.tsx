import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import type { ComplaintFormState } from "../types";
import { RichTextEditor } from "@/features/employees-hr/warnings/components/RichTextEditor";
import { ComplaintRecipientField } from "./ComplaintRecipientField";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { useComplaintOrgData } from "../hooks/useComplaintOrgData";

interface ComplaintInfoFieldsProps {
  form: ComplaintFormState;
  setForm: React.Dispatch<React.SetStateAction<ComplaintFormState>>;
  branchId?: string | null;
  branchName?: string | null;
}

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
    <div>
      <div className="text-sm font-bold text-primary uppercase tracking-wide">{$ui("COMPLAINT/SUGGESTION INFO")}</div>
      <div className="border-b border-border mt-2 mb-6" />

      <div className="space-y-5">
        {/* Filing Date */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          <label className="sm:w-52 text-xs font-semibold text-foreground sm:text-right">{$ui("Filing Date")}<span className="text-rose-500">*</span>
          </label>
          <div className="w-full sm:w-[350px]">
            <DatePickerDMY
              required
              value={form.entry_date}
              onChange={(iso) => updateField("entry_date", iso)}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Complaint/Suggestion To (Division / Department) */}
        <ComplaintRecipientField
          form={form}
          updateField={updateField}
          buDivisions={buDivisions}
          buDepartments={buDepartments}
          onCategoryChange={handleCategoryChange}
        />

        {/* Subject */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          <label className="sm:w-52 text-xs font-semibold text-foreground sm:text-right">{$ui("Complaint/Suggestion Subject")}<span className="text-rose-500">*</span>
          </label>
          <div className="flex-1 max-w-2xl">
            <input
              type="text"
              required
              placeholder={$ui("Complaint/Suggestion Subject")}
              value={form.subject}
              onChange={(e) => updateField("subject", e.target.value)}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Detail */}
        <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
          <label className="sm:w-52 text-xs font-semibold text-foreground sm:text-right sm:pt-2">{$ui("Complaint/Suggestion Detail")}<span className="text-rose-500">*</span>
          </label>
          <div className="flex-1 max-w-2xl">
            <RichTextEditor
              value={form.details}
              onChange={(val) => updateField("details", val)}
              placeholder={$ui("Provide detailed description...")}
              minHeight="140px"
            />
          </div>
        </div>

        {/* Suggestion */}
        <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
          <label className="sm:w-52 text-xs font-semibold text-foreground sm:text-right sm:pt-2">{$ui("Suggestion")}</label>
          <div className="flex-1 max-w-2xl">
            <RichTextEditor
              value={form.suggestion}
              onChange={(val) => updateField("suggestion", val)}
              placeholder={$ui("Provide constructive suggestions...")}
              minHeight="140px"
            />
          </div>
        </div>

        {/* Remark */}
        <div className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
          <label className="sm:w-52 text-xs font-semibold text-foreground sm:text-right sm:pt-2">{$ui("Remark")}</label>
          <div className="flex-1 max-w-2xl">
            <textarea
              rows={2}
              placeholder={$ui("Remark")}
              value={form.remark}
              onChange={(e) => updateField("remark", e.target.value)}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
});
