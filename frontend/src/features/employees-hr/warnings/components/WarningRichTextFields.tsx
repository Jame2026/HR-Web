import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useId } from "react";
import type { NewRecord } from "../types";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface WarningRichTextFieldsProps {
  newRecord: NewRecord;
  handleFieldChange: (field: keyof NewRecord, value: any) => void;
}

const textareaClass =
  "w-full h-[36px] min-h-[36px] px-3.5 py-1.5 rounded-[6px] bg-white dark:bg-background border border-slate-200 dark:border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] transition-all resize-y";

export const WarningRichTextFields = memo(function WarningRichTextFields({
  newRecord,
  handleFieldChange,
}: WarningRichTextFieldsProps) {
  const $ui = useAppUiText();
  const descriptionId = useId();
  const actionId = useId();
  const promiseId = useId();
  const remarkId = useId();

  return (
    <>
      <FieldRow label="Description of Violation" required htmlFor={descriptionId}>
        <textarea
          id={descriptionId}
          rows={1}
          required
          value={newRecord.description || ""}
          onChange={(e) => handleFieldChange("description", e.target.value)}
          placeholder={$ui("Description of Violation")}
          className={textareaClass}
        />
      </FieldRow>

      <FieldRow label="Action to Be Taken" required htmlFor={actionId}>
        <textarea
          id={actionId}
          rows={1}
          required
          value={newRecord.action_to_take || newRecord.action_taken || ""}
          onChange={(e) => {
            handleFieldChange("action_to_take", e.target.value);
            handleFieldChange("action_taken", e.target.value);
          }}
          placeholder={$ui("Action to Be Taken")}
          className={textareaClass}
        />
      </FieldRow>

      <FieldRow label="Employee Promise" required htmlFor={promiseId}>
        <textarea
          id={promiseId}
          rows={1}
          required
          value={newRecord.employee_promise || ""}
          onChange={(e) => handleFieldChange("employee_promise", e.target.value)}
          placeholder={$ui("Employee Promise")}
          className={textareaClass}
        />
      </FieldRow>

      <FieldRow label="Remark" htmlFor={remarkId}>
        <textarea
          id={remarkId}
          rows={1}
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
