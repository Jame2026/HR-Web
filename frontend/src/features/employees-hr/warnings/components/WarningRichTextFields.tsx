import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useId } from "react";
import type { NewRecord } from "../types";
import { RichTextEditor } from "./RichTextEditor";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface WarningRichTextFieldsProps {
  newRecord: NewRecord;
  handleFieldChange: (field: keyof NewRecord, value: any) => void;
}

const textareaClass =
  "w-full px-3.5 py-2 rounded-[6px] bg-white dark:bg-background border border-slate-200 dark:border-border text-sm text-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] transition-all resize-y";

export const WarningRichTextFields = memo(function WarningRichTextFields({
  newRecord,
  handleFieldChange,
}: WarningRichTextFieldsProps) {
  const $ui = useAppUiText();
  const remarkId = useId();
  return (
    <>
      <FieldRow label="Description of Violation" required className="sm:items-start">
        <RichTextEditor
          value={newRecord.description || ""}
          onChange={(val) => handleFieldChange("description", val)}
          placeholder=""
          minHeight="140px"
        />
      </FieldRow>

      <FieldRow label="Action to Be Taken" required className="sm:items-start">
        <RichTextEditor
          value={newRecord.action_to_take || newRecord.action_taken || ""}
          onChange={(val) => {
            handleFieldChange("action_to_take", val);
            handleFieldChange("action_taken", val);
          }}
          placeholder=""
          minHeight="140px"
        />
      </FieldRow>

      <FieldRow label="Employee Promise" required className="sm:items-start">
        <RichTextEditor
          value={newRecord.employee_promise || ""}
          onChange={(val) => handleFieldChange("employee_promise", val)}
          placeholder=""
          minHeight="140px"
        />
      </FieldRow>

      <FieldRow label="Remark" htmlFor={remarkId} className="sm:items-start">
        <textarea
          id={remarkId}
          rows={3}
          value={newRecord.remark || newRecord.notes || ""}
          onChange={(e) => {
            handleFieldChange("remark", e.target.value);
            handleFieldChange("notes", e.target.value);
          }}
          placeholder={$ui("Remark")}
          className={textareaClass}
        />
      </FieldRow>
    </>
  );
});
