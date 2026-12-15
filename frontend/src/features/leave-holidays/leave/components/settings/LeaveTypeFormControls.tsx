import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { AVAILABLE_CONTRACT_TYPES } from "../../hooks/useLeaveSettings";
import { Switch } from "@/shared/components/ui/switch";

export const FORM_SELECT_CLASS =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-foreground shadow-xs focus:border-[#1D64F2] focus:outline-none focus:ring-1 focus:ring-[#1D64F2] dark:border-border dark:bg-background";

export const FORM_INPUT_CLASS =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-foreground shadow-xs focus:border-[#1D64F2] focus:outline-none focus:ring-1 focus:ring-[#1D64F2] dark:border-border dark:bg-background";

interface SectionCardProps {
  id?: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const LeaveTypeSectionCard: React.FC<SectionCardProps> = ({
  id,
  title,
  subtitle,
  children,
}) => {
  const $ui = useAppUiText();
  return (
    <section
      id={id}
      className="scroll-mt-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-border dark:bg-card"
    >
      <div className="mb-4">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="text-sm font-bold text-foreground">{$ui(title)}</h2>
          {subtitle && <span className="text-xs text-muted-foreground">{$ui(subtitle)}</span>}
        </div>
      </div>
      {children}
    </section>
  );
};

interface FieldLabelProps {
  label: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
}

export const FormFieldBlock: React.FC<FieldLabelProps> = ({
  label,
  required,
  htmlFor,
  children,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-slate-700 dark:text-slate-300">
        {$ui(label)}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </label>
      {children}
    </div>
  );
};

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedToggleProps<T extends string> {
  label: string;
  required?: boolean;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (next: T) => void;
}

export function SegmentedToggle<T extends string>({
  label,
  required,
  value,
  options,
  onChange,
}: Readonly<SegmentedToggleProps<T>>) {
  const $ui = useAppUiText();
  return (
    <FormFieldBlock label={label} required={required}>
      <div className="inline-flex h-9 w-full rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 dark:border-border dark:bg-muted">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`flex-1 cursor-pointer rounded-md px-3 text-xs font-semibold transition-colors ${
                active
                  ? "bg-[#1D64F2] text-white shadow-xs"
                  : "text-slate-600 hover:text-foreground dark:text-muted-foreground"
              }`}
            >
              {$ui(opt.label)}
            </button>
          );
        })}
      </div>
    </FormFieldBlock>
  );
}

interface ToggleFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
}

export const ToggleField: React.FC<ToggleFieldProps> = ({
  label,
  checked,
  onChange,
  id,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-slate-700 dark:text-slate-300">
        {$ui(label)}
      </label>
      <div className="flex h-9 items-center">
        <Switch
          id={id}
          checked={checked}
          onCheckedChange={onChange}
          className="data-[state=checked]:bg-[#1D64F2] data-[state=unchecked]:bg-slate-200 dark:data-[state=unchecked]:bg-slate-700"
        />
      </div>
    </div>
  );
};

interface ContractChipPickerProps {
  label: string;
  selectId: string;
  contracts: string[];
  onChange: (next: string[]) => void;
}

export const ContractChipPicker: React.FC<ContractChipPickerProps> = ({
  label,
  selectId,
  contracts,
  onChange,
}) => {
  const $ui = useAppUiText();
  const available = AVAILABLE_CONTRACT_TYPES.filter((c) => !contracts.includes(c));

  const addContract = (value: string) => {
    if (!value || contracts.includes(value)) return;
    onChange([...contracts, value]);
  };

  const removeContract = (value: string) => {
    onChange(contracts.filter((item) => item !== value));
  };

  return (
    <FormFieldBlock label={label} htmlFor={selectId}>
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 shadow-xs dark:border-border dark:bg-background">
        {contracts.map((item) => (
          <span
            key={item}
            className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {item}
            <button
              type="button"
              onClick={() => removeContract(item)}
              aria-label={`Remove ${item}`}
              className="cursor-pointer text-slate-400 hover:text-rose-500"
            >
              ×
            </button>
          </span>
        ))}
        <select
          id={selectId}
          value=""
          onChange={(e) => addContract(e.target.value)}
          aria-label={$ui(label)}
          className="min-w-[8rem] flex-1 cursor-pointer border-0 bg-transparent py-0.5 text-xs text-muted-foreground focus:outline-none"
        >
          <option value="">
            {contracts.length === 0 ? $ui("Select contract type...") : $ui("+ Add contract...")}
          </option>
          {available.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
    </FormFieldBlock>
  );
};
