import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import React from "react";
import { MAX_LEAVE_OPTIONS, type InvalidLeaveOption, type LeaveOption } from "../../utils/leaveOptions";
import { ADD_BUTTON_CLASS, FORM_INPUT_CLASS, LeaveTypeSectionCard } from "./LeaveTypeFormControls";
import { LeaveTypeNumberInput } from "./LeaveTypeNumberInput";

interface LeaveTypeOptionsSectionProps {
  options: LeaveOption[];
  invalid: InvalidLeaveOption | null;
  onChange: (options: LeaveOption[]) => void;
}

const NAME_FIELDS = [
  { key: "name", label: "Option Name" },
  { key: "name_km", label: "Khmer Name" },
] as const;

export const LeaveTypeOptionsSection: React.FC<LeaveTypeOptionsSectionProps> = ({ options, invalid, onChange }) => {
  const $ui = useAppUiText();

  const updateOption = (id: string, patch: Partial<LeaveOption>) => {
    onChange(options.map((option) => (option.id === id ? { ...option, ...patch } : option)));
  };

  const updateDays = (id: string, raw: string) => {
    const days = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(days)) return;
    updateOption(id, { days: Math.min(366, Math.max(0, Math.round(days))) });
  };

  return (
    <LeaveTypeSectionCard id="section-leave-options" title="Leave Options">
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 text-[12px] text-slate-500">
            {$ui("Employees choose one of these when requesting this leave. Days fills in the To Date; use 0 to leave it unchanged.")}
          </p>
          <button
            type="button"
            onClick={() => onChange([...options, { id: crypto.randomUUID(), name: "", name_km: "", days: 1 }])}
            disabled={options.length >= MAX_LEAVE_OPTIONS}
            className={ADD_BUTTON_CLASS}
          >
            <AppIcon className="ri-add-circle-line text-sm" />
            <span>{$ui("Add Option")}</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-border">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#fafafa] text-left text-xs text-slate-800 dark:bg-muted dark:text-slate-200">
                {NAME_FIELDS.map((field) => (
                  <th key={field.key} className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">
                    {$ui(field.label)}
                  </th>
                ))}
                <th className="w-28 border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">{$ui("Days")}</th>
                <th className="w-12 border-b border-slate-200 px-3 py-2 dark:border-border" />
              </tr>
            </thead>
            <tbody>
              {options.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-2.5 text-center text-slate-500">
                    {$ui("No records found")}
                  </td>
                </tr>
              )}
              {options.map((option, index) => (
                <tr key={option.id} className="border-b border-slate-100 last:border-b-0 dark:border-border">
                  {NAME_FIELDS.map((field) => (
                    <td key={field.key} className="min-w-[180px] px-3 py-2">
                      <input
                        id={`leave-option-${field.key}-${index}`}
                        type="text"
                        value={option[field.key] ?? ""}
                        maxLength={200}
                        aria-label={$ui(field.label)}
                        aria-invalid={invalid?.index === index && invalid.field === field.key}
                        onChange={(event) => updateOption(option.id, { [field.key]: event.target.value })}
                        className={`${FORM_INPUT_CLASS} max-w-none aria-[invalid=true]:border-rose-500`}
                      />
                    </td>
                  ))}
                  <td className="px-3 py-2">
                    <LeaveTypeNumberInput
                      id={`leave-option-days-${index}`}
                      aria-label={$ui("Days")}
                      allowDecimal={false}
                      min={0}
                      max={366}
                      value={option.days}
                      onCommit={(raw) => updateDays(option.id, raw)}
                      className={FORM_INPUT_CLASS}
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => onChange(options.filter((item) => item.id !== option.id))}
                      aria-label={`${$ui("Remove")} ${option.name}`}
                      title={$ui("Remove")}
                      className="cursor-pointer text-slate-500 transition-colors hover:text-rose-500"
                    >
                      <AppIcon className="ri-delete-bin-line text-base" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {invalid && (
          <p role="alert" className="text-[12px] text-rose-500">
            {$ui("Each option needs a name, and names cannot be repeated.")}
          </p>
        )}
      </div>
    </LeaveTypeSectionCard>
  );
};
