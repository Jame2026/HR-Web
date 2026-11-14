import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AssignFormState } from "./types";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface AssignAssetFormFieldsProps {
  formState: AssignFormState;
  setFormState: React.Dispatch<React.SetStateAction<AssignFormState>>;
}

export const AssignAssetFormFields = memo(function AssignAssetFormFields({
  formState,
  setFormState,
}: AssignAssetFormFieldsProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4 max-w-2xl">
      {/* Assign For */}
      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-3">
        <label className="text-xs font-semibold text-foreground sm:text-right">{$ui("Assign For")}</label>
        <div className="flex items-center gap-4 text-xs text-foreground">
          {(["Full Day", "Half Day", "Hourly"] as const).map((mode) => (
            <label key={mode} className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="assignFor"
                value={mode}
                checked={formState.assignFor === mode}
                onChange={() => setFormState((p) => ({ ...p, assignFor: mode }))}
                className="w-3.5 h-3.5 text-primary focus:ring-primary"
              />
              <span>{mode}</span>
            </label>
          ))}
        </div>
      </div>

      {/* From Date */}
      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-3">
        <label className="text-xs font-semibold text-foreground sm:text-right">{$ui("From Date")}<span className="text-rose-500">*</span>
        </label>
        <div className="w-full max-w-xs">
          <DatePickerDMY
            required
            value={formState.fromDate}
            onChange={(iso) => setFormState((p) => ({ ...p, fromDate: iso }))}
            className="px-3 py-1.5 rounded-md border border-input text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white w-full"
          />
        </div>
      </div>

      {/* To Date */}
      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-start gap-3">
        <label className="text-xs font-semibold text-foreground sm:text-right pt-1.5">{$ui("To Date")}<span className="text-rose-500">*</span>
        </label>
        <div className="space-y-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
            <input
              type="radio"
              name="toDateChoice"
              checked={formState.toDateNever}
              onChange={() => setFormState((p) => ({ ...p, toDateNever: true }))}
              className="w-3.5 h-3.5 text-primary focus:ring-primary"
            />
            <span>{$ui("Never")}</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="radio"
              name="toDateChoice"
              checked={!formState.toDateNever}
              onChange={() => setFormState((p) => ({ ...p, toDateNever: false }))}
              className="w-3.5 h-3.5 text-primary focus:ring-primary"
            />
            <div className="w-full max-w-xs">
              <DatePickerDMY
                disabled={formState.toDateNever}
                value={formState.toDate}
                onChange={(iso) => setFormState((p) => ({ ...p, toDate: iso }))}
                className="px-3 py-1.5 rounded-md border border-input text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white disabled:bg-muted disabled:text-muted-foreground w-full"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Remark */}
      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-start gap-3">
        <label className="text-xs font-semibold text-foreground sm:text-right pt-1.5">{$ui("Remark")}<span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={3}
          value={formState.remark}
          onChange={(e) => setFormState((p) => ({ ...p, remark: e.target.value }))}
          placeholder={$ui("Remark")}
          className="w-full px-3 py-2 rounded-md border border-input text-xs text-foreground placeholder-slate-400 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white resize-none"
        />
      </div>
    </div>
  );
});
