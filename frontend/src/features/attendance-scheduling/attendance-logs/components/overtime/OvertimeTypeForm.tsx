import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useId } from "react";

export interface OvertimeTypeEntry {
  code: string;
  name: string;
  rate: number;
  remark: string;
}

interface OvertimeTypeFormProps {
  isNew: boolean;
  form: OvertimeTypeEntry;
  setForm: React.Dispatch<React.SetStateAction<OvertimeTypeEntry>>;
  onSave: () => void;
  onCancel: () => void;
}

export function OvertimeTypeForm({
  isNew,
  form,
  setForm,
  onSave,
  onCancel,
}: Readonly<OvertimeTypeFormProps>) {
  const $ui = useAppUiText();
  const id = useId();
  return (
    <div className="p-6 border-b border-border bg-muted">
      <p className="text-[11px] font-bold text-primary dark:text-sky-400 uppercase tracking-wider mb-4">
        {isNew ? $ui("Add New Type") : $ui("Edit Overtime Type")}
      </p>

      {/* Overtime Type Code */}
      <div className="flex items-start gap-4 mb-3">
        <label htmlFor={`${id}-code`} className="w-44 shrink-0 text-xs font-semibold text-foreground pt-2.5 text-right">{$ui("Overtime Type Code")}<span className="text-rose-400">*</span>
        </label>
        <input
          id={`${id}-code`}
          type="text"
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value })}
          placeholder={$ui("Overtime Type Code")}
          className="flex-1 px-3 py-2.5 bg-white border border-input rounded-lg text-xs font-medium text-foreground focus:outline-none focus:border-primary dark:focus:border-sky-500 transition-colors placeholder:text-gray-300"
        />
      </div>

      {/* Overtime Type Name */}
      <div className="flex items-start gap-4 mb-3">
        <label htmlFor={`${id}-name`} className="w-44 shrink-0 text-xs font-semibold text-foreground pt-2.5 text-right">{$ui("Overtime Type Name")}<span className="text-rose-400">*</span>
        </label>
        <input
          id={`${id}-name`}
          type="text"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder={$ui("Overtime Type Name")}
          className="flex-1 px-3 py-2.5 bg-white border border-input rounded-lg text-xs font-medium text-foreground focus:outline-none focus:border-primary dark:focus:border-sky-500 transition-colors placeholder:text-gray-300"
        />
      </div>

      {/* Rate */}
      <div className="flex items-start gap-4 mb-3">
        <label htmlFor={`${id}-rate`} className="w-44 shrink-0 text-xs font-semibold text-foreground pt-2.5 text-right">{$ui("Rate")}<span className="text-rose-400">*</span>
        </label>
        <input
          id={`${id}-rate`}
          type="number"
          step="0.1"
          min="1"
          value={form.rate}
          onChange={(e) => setForm({ ...form, rate: Number.parseFloat(e.target.value) || 1 })}
          placeholder={$ui("Rate")}
          className="flex-1 px-3 py-2.5 bg-white border border-input rounded-lg text-xs font-medium text-foreground focus:outline-none focus:border-primary dark:focus:border-sky-500 transition-colors"
        />
      </div>

      {/* Remark */}
      <div className="flex items-start gap-4 mb-5">
        <label htmlFor={`${id}-remark`} className="w-44 shrink-0 text-xs font-semibold text-foreground pt-2.5 text-right">{$ui("Remark")}</label>
        <textarea
          id={`${id}-remark`}
          value={form.remark}
          onChange={(e) => setForm({ ...form, remark: e.target.value })}
          placeholder={$ui("Remark")}
          rows={3}
          className="flex-1 px-3 py-2.5 bg-white border border-input rounded-lg text-xs font-medium text-foreground focus:outline-none focus:border-primary dark:focus:border-sky-500 transition-colors resize-none placeholder:text-gray-300"
        />
      </div>

      {/* Form Actions */}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-1.5 px-4 py-2 border border-input rounded-lg text-xs font-bold text-foreground hover:bg-accent cursor-pointer transition-colors"
        >
          <i className="ri-close-line" />
          <span>{$ui("Cancel")}</span>
        </button>
        <button
          type="button"
          onClick={onSave}
          className="flex items-center gap-1.5 px-5 py-2 bg-primary hover:bg-primary text-primary-foreground rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
        >
          <i className="ri-checkbox-circle-line" />
          <span>{$ui("Done")}</span>
        </button>
      </div>
    </div>
  );
}
