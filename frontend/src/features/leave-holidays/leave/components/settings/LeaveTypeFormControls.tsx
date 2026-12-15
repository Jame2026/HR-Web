import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useRef, useState } from "react";
import { AVAILABLE_CONTRACT_TYPES } from "../../hooks/useLeaveSettings";
import { AppIcon } from "@/shared/components/ui/app-icon";

const BRAND = "#2F80C8";

export const FORM_SELECT_CLASS =
  "h-9 w-full max-w-[460px] cursor-pointer rounded-lg border border-slate-300 bg-white px-3 text-[13px] text-slate-800 focus:border-[#2F80C8] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 dark:border-border dark:bg-background";

export const FORM_INPUT_CLASS =
  "h-9 w-full max-w-[460px] rounded-lg border border-slate-300 bg-white px-3 text-[13px] text-slate-800 focus:border-[#2F80C8] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 dark:border-border dark:bg-background";

export const FORM_INPUT_SM_CLASS =
  "h-9 w-24 rounded-lg border border-slate-300 bg-white px-3 text-[13px] text-slate-800 focus:border-[#2F80C8] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 dark:border-border dark:bg-background";

export const ADD_BUTTON_CLASS =
  "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[#2F80C8] bg-white px-2.5 text-xs font-medium text-[#2F80C8] transition-colors hover:bg-[#2F80C8]/5 disabled:cursor-not-allowed disabled:opacity-50";

interface SectionCardProps {
  id?: string;
  title: string;
  children: React.ReactNode;
}

export const LeaveTypeSectionCard: React.FC<SectionCardProps> = ({
  id,
  title,
  children,
}) => {
  const $ui = useAppUiText();
  return (
    <section id={id} className="scroll-mt-4">
      <h2 className="border-b border-slate-200 pb-2.5 text-[13px] font-semibold uppercase tracking-[0.02em] text-[#2F80C8]">
        {$ui(title)}
      </h2>
      <div className="pt-5">{children}</div>
    </section>
  );
};

interface FormRowProps {
  label: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
  alignTop?: boolean;
}

/** Label on the left (right aligned), control on the right, like the reference form. */
export const FormRow: React.FC<FormRowProps> = ({
  label,
  required,
  htmlFor,
  children,
  alignTop = false,
}) => {
  const $ui = useAppUiText();
  return (
    <div
      className={`flex flex-col gap-1.5 md:flex-row md:gap-5 ${
        alignTop ? "md:items-start" : "md:items-center"
      }`}
    >
      <label
        htmlFor={htmlFor}
        className={`shrink-0 text-[13px] text-slate-700 dark:text-slate-300 md:w-[210px] md:text-right ${
          alignTop ? "md:pt-2" : ""
        }`}
      >
        {$ui(label)}
        {required && <span className="ml-0.5 text-rose-500"> *</span>}
      </label>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
};

interface FieldLabelProps {
  label: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}

export const FormFieldBlock: React.FC<FieldLabelProps> = ({
  label,
  required,
  htmlFor,
  children,
  className,
}) => {
  const $ui = useAppUiText();
  return (
    <div className={`min-w-0 space-y-1 ${className ?? ""}`}>
      <label htmlFor={htmlFor} className="block text-[13px] text-slate-700 dark:text-slate-300">
        {$ui(label)}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </label>
      {children}
    </div>
  );
};

interface CheckboxFieldProps {
  id?: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Leave room for the label column so the checkbox lines up with inputs. */
  withLabelColumn?: boolean;
}

export const CheckboxField: React.FC<CheckboxFieldProps> = ({
  id,
  label,
  checked,
  onChange,
  disabled,
  withLabelColumn = true,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-5">
      {withLabelColumn && <span aria-hidden="true" className="hidden shrink-0 md:block md:w-[210px]" />}
      <label htmlFor={id} className="inline-flex w-fit cursor-pointer items-center gap-2.5 text-[13px] text-slate-800 dark:text-slate-200">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="size-[15px] cursor-pointer rounded border-slate-300 accent-[#2F80C8] disabled:cursor-not-allowed"
        />
        <span>{$ui(label)}</span>
      </label>
    </div>
  );
};

interface RadioOption<T extends string> {
  value: T;
  label: string;
}

interface RadioGroupFieldProps<T extends string> {
  label?: string;
  required?: boolean;
  name: string;
  value: T;
  options: readonly RadioOption<T>[];
  onChange: (next: T) => void;
  disabled?: boolean;
}

export const RadioGroupField = <T extends string>({
  label,
  required,
  name,
  value,
  options,
  onChange,
  disabled,
}: Readonly<RadioGroupFieldProps<T>>) => {
  const $ui = useAppUiText();
  const group = (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {options.map((opt) => (
        <label
          key={opt.value}
          className={`inline-flex items-center gap-2 text-[13px] ${
            disabled ? "cursor-not-allowed text-slate-400" : "cursor-pointer text-slate-800 dark:text-slate-200"
          }`}
        >
          <input
            type="radio"
            name={name}
            value={opt.value}
            checked={opt.value === value}
            disabled={disabled}
            onChange={() => onChange(opt.value)}
            className="size-[15px] cursor-pointer border-slate-300 accent-[#2F80C8] disabled:cursor-not-allowed"
          />
          <span>{$ui(opt.label)}</span>
        </label>
      ))}
    </div>
  );

  if (!label) return group;
  return (
    <FormRow label={label} required={required}>
      {group}
    </FormRow>
  );
};

interface ContractTypeTableProps {
  label: string;
  selectId: string;
  contracts: string[];
  onChange: (next: string[]) => void;
}

/** Contract type list shown as a table with an outlined add button, like the reference. */
export const ContractTypeTable: React.FC<ContractTypeTableProps> = ({
  label,
  selectId,
  contracts,
  onChange,
}) => {
  const $ui = useAppUiText();
  const [adding, setAdding] = useState(false);
  const selectRef = useRef<HTMLSelectElement>(null);
  const available = AVAILABLE_CONTRACT_TYPES.filter((c) => !contracts.includes(c));

  const addContract = (value: string) => {
    if (!value || contracts.includes(value)) return;
    onChange([...contracts, value]);
    setAdding(false);
  };

  const removeContract = (value: string) => {
    onChange(contracts.filter((item) => item !== value));
  };

  useEffect(() => {
    if (adding) selectRef.current?.focus();
  }, [adding]);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] text-slate-700 dark:text-slate-300">{$ui(label)}</span>
        <div className="flex items-center gap-2">
          {adding && (
            <select
              id={selectId}
              ref={selectRef}
              value=""
              onChange={(e) => addContract(e.target.value)}
              aria-label={$ui(label)}
              className="h-8 min-w-[160px] cursor-pointer rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-[#2F80C8] focus:outline-none"
            >
              <option value="">{$ui("Select contract type...")}</option>
              {available.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={!available.length}
            onClick={() => setAdding((prev) => !prev)}
            className={ADD_BUTTON_CLASS}
          >
            <AppIcon className="ri-add-circle-line text-sm" />
            <span>{$ui("Add Contract Type")}</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="bg-[#fafafa] text-left text-xs text-slate-800 dark:bg-muted">
              <th className="w-14 border-b border-slate-200 px-3 py-2 font-semibold">{$ui("No.")}</th>
              <th className="border-b border-slate-200 px-3 py-2 font-semibold">{$ui("Contract Type")}</th>
              <th className="w-16 border-b border-slate-200 px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {contracts.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-3 py-2.5 text-center text-[13px] font-semibold text-slate-800">
                  {$ui("No records found")}
                </td>
              </tr>
            ) : (
              contracts.map((item, index) => (
                <tr key={item} className="border-b border-slate-100 last:border-b-0">
                  <td className="px-3 py-2 text-slate-800 dark:text-slate-200">{index + 1}</td>
                  <td className="px-3 py-2 uppercase text-slate-800 dark:text-slate-200">{item}</td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => removeContract(item)}
                      aria-label={`${$ui("Remove")} ${item}`}
                      title={$ui("Remove")}
                      className="cursor-pointer text-slate-500 transition-colors hover:text-rose-500"
                    >
                      <AppIcon className="ri-delete-bin-line text-sm" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export { BRAND };
