import { useId } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Card } from "@/shared/components/ui/card";
import { SearchableSelect } from "@/components/SearchableSelect";
import { reviewerTypeLabels, type ApprovalReviewer, type ReviewerType, type ApprovalSettings } from "./api";
import { inputClass, secondaryClass } from "./styles";
import { EmployeeSelect } from "./EmployeeSelect";

/** Inputs for one reviewer: title, reviewer type, employee or role, leave-day condition, step number. */
export function ReviewerFields({ reviewer, roles, stepNumber, defaultTitle, onStepChange, onChange, remove, canRemove }: {
  reviewer: ApprovalReviewer; roles: ApprovalSettings["roles"]; stepNumber: string; defaultTitle: string; onStepChange: (value: string) => void;
  onChange: (reviewer: ApprovalReviewer) => void; remove: () => void; canRemove: boolean;
}) {
  const $ui = useUiText();
  const conditionHelpId = useId();
  const reviewerTypeId = useId();
  const roleId = useId();
  return <Card className="grid min-w-0 items-end gap-2 bg-muted/40 p-3 sm:p-4 md:grid-cols-[40%_minmax(0,1fr)] md:gap-x-3">
    <label className="col-span-full min-w-0 space-y-1 text-sm md:col-span-1">
      <span className="block">{$ui("Flow title")}</span>
      <input className={`${inputClass} h-10`} maxLength={120} placeholder={defaultTitle} value={reviewer.title ?? ""}
        onChange={event => onChange({ ...reviewer, title: event.target.value })} />
    </label>
    <div className="min-w-0">
      <label htmlFor={reviewerTypeId} className="sr-only">{$ui("Reviewer type")}</label>
      <SearchableSelect
        portalled
        id={reviewerTypeId}
        value={reviewer.type}
        options={Object.entries(reviewerTypeLabels).map(([type, label]) => ({ value: type, label: $ui(label) }))}
        placeholder={$ui("Reviewer type")}
        searchPlaceholder={$ui("Search...")}
        onChange={type => type && type !== reviewer.type && onChange({ ...reviewer, target: undefined, type: type as ReviewerType })}
        buttonClassName="min-h-10 !rounded-lg !bg-background !text-sm"
      />
    </div>
    {(reviewer.type === "employee" || reviewer.type === "role") && <div className="col-span-full min-w-0 md:col-span-1 md:col-start-2">
      {reviewer.type === "employee" && <EmployeeSelect target={reviewer.target} onChange={target => onChange({ ...reviewer, target })} />}
      {reviewer.type === "role" && <>
        <label htmlFor={roleId} className="sr-only">{$ui("Select role")}</label>
        <SearchableSelect
          portalled
          required
          id={roleId}
          value={reviewer.target || ""}
          options={roles.map(role => ({ value: role.id, label: role.name }))}
          placeholder={$ui("Select role")}
          searchPlaceholder={$ui("Search roles...")}
          onChange={target => onChange({ ...reviewer, target: target || undefined })}
          buttonClassName="min-h-10 !rounded-lg !bg-background !text-sm"
        />
      </>}
    </div>}
    <div className="col-span-full grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
      <label className="col-span-full min-w-0 space-y-1 text-sm sm:col-span-1">
        <span className="block" title={$ui("The leave-day condition is saved with the reviewer. Time Request approvals do not use it.")}>{$ui("Condition")}</span>
        <span id={conditionHelpId} className="sr-only">{$ui("The leave-day condition is saved with the reviewer. Time Request approvals do not use it.")}</span>
        <span className="flex items-center gap-2">
          <span className="shrink-0">{$ui("Leave >=")}</span>
          <input type="number" min={0} step="any" aria-label={$ui("Minimum leave days")} aria-describedby={conditionHelpId}
            className={`${inputClass} h-10 min-w-0`} placeholder="0" value={reviewer.minimumLeaveDays ?? ""}
            onChange={event => onChange({ ...reviewer, minimumLeaveDays: event.target.value === "" ? undefined : event.target.valueAsNumber })} />
        </span>
      </label>
      <label className="col-span-full flex min-w-0 items-center gap-2 whitespace-nowrap text-sm sm:col-span-1">
        {$ui("Step")}
        <input type="number" min={1} step={1} value={stepNumber}
          onChange={event => onStepChange(event.target.value)} className={`${inputClass} h-10 min-w-0 tabular-nums`} />
      </label>
      <label className="flex min-h-10 items-center gap-2 text-sm sm:justify-self-center">
        <input type="checkbox" checked={reviewer.displayInPrint !== false}
          onChange={event => onChange({ ...reviewer, displayInPrint: event.target.checked })} />
        {$ui("Display in print")}
      </label>
      <button type="button" className={`${secondaryClass} inline-flex size-10 items-center justify-center !p-0`}
        disabled={!canRemove} onClick={remove} aria-label={$ui("Remove reviewer")}><i aria-hidden="true" className="ri-delete-bin-line" /></button>
    </div>
  </Card>;
}
