import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import React from "react";
import { FORM_INPUT_CLASS } from "./LeaveTypeFormControls";
import { LeaveTypeNumberInput } from "./LeaveTypeNumberInput";

export interface RangeRuleColumn<T> {
  key: keyof T & string;
  label: string;
  allowDecimal?: boolean;
  max: number;
}

interface LeaveTypeRangeRulesTableProps<T extends { from_days: number; to_days: number }> {
  idPrefix: string;
  rules: T[];
  columns: RangeRuleColumn<T>[];
  emptyRule: T;
  onChange: (rules: T[]) => void;
  hint: string;
}

const MAX_RULES = 20;

export const LeaveTypeRangeRulesTable = <T extends { from_days: number; to_days: number }>({
  idPrefix,
  rules,
  columns,
  emptyRule,
  onChange,
  hint,
}: LeaveTypeRangeRulesTableProps<T>) => {
  const $ui = useAppUiText();
  const rows = rules.length ? rules : [emptyRule];

  const updateRow = (index: number, key: keyof T & string, raw: string, column: RangeRuleColumn<T>) => {
    const num = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(num)) return;
    const value = Math.min(column.max, Math.max(0, column.allowDecimal ? Math.round(num * 10) / 10 : Math.round(num)));
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  };

  const addRow = (index: number) => {
    if (rows.length >= MAX_RULES) return;
    const previous = rows[index];
    const from = previous.to_days > 0 ? Math.round((previous.to_days + 0.5) * 10) / 10 : previous.from_days;
    const next = [...rows];
    next.splice(index + 1, 0, { ...emptyRule, from_days: from });
    onChange(next);
  };

  const removeRow = (index: number) => {
    onChange(rows.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-1.5 md:pl-[230px]">
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-border">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="bg-[#fafafa] text-left text-xs text-slate-800 dark:bg-muted dark:text-slate-200">
              {columns.map((column) => (
                <th key={column.key} className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">
                  {$ui(column.label)}
                </th>
              ))}
              <th className="w-20 border-b border-slate-200 px-3 py-2 dark:border-border" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-slate-100 last:border-b-0 dark:border-border">
                {columns.map((column) => (
                  <td key={column.key} className="px-3 py-2">
                    <LeaveTypeNumberInput
                      id={`${idPrefix}-${column.key}-${index}`}
                      aria-label={$ui(column.label)}
                      allowDecimal={column.allowDecimal ?? false}
                      min={0}
                      max={column.max}
                      value={Number(row[column.key])}
                      onCommit={(raw) => updateRow(index, column.key, raw, column)}
                      className={FORM_INPUT_CLASS}
                    />
                  </td>
                ))}
                <td className="px-3 py-2">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => addRow(index)}
                      disabled={rows.length >= MAX_RULES}
                      aria-label={$ui("Add row")}
                      title={$ui("Add row")}
                      className="cursor-pointer text-[#2F80C8] transition-colors hover:text-[#266eb0] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <AppIcon className="ri-add-circle-line text-base" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRow(index)}
                      disabled={!rules.length}
                      aria-label={$ui("Remove")}
                      title={$ui("Remove")}
                      className="cursor-pointer text-slate-500 transition-colors hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <AppIcon className="ri-delete-bin-line text-base" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[12px] text-slate-500">{$ui(hint)}</p>
    </div>
  );
};
