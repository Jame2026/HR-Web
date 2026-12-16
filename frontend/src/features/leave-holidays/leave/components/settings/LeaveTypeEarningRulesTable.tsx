import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import {
  MAX_RULE_DAYS,
  PARTIAL_MONTH_OPERATOR_OPTIONS,
  cloneDefaultPartialMonthRules,
  nextRuleId,
  usesLowerBound,
  usesUpperBound,
  type PartialMonthRule,
  type PartialMonthRuleOperator,
  type PartialMonthRuleValidation,
} from "../../utils/leavePartialMonthRules";
import { ADD_BUTTON_CLASS, FormSelect } from "./LeaveTypeFormControls";

interface LeaveTypeEarningRulesTableProps {
  rules: PartialMonthRule[];
  onChange: (next: PartialMonthRule[]) => void;
  validation: PartialMonthRuleValidation;
  disabled?: boolean;
}

const CELL_INPUT_CLASS =
  "h-8 w-full min-w-[64px] rounded-md border border-slate-300 bg-white px-2 text-[13px] text-slate-800 focus:border-[#2F80C8] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 dark:border-border dark:bg-background dark:text-slate-200";

function parseDays(value: string): number | null {
  if (value.trim() === "") return null;
  const num = Math.round(Number(value));
  if (!Number.isFinite(num)) return null;
  return Math.min(MAX_RULE_DAYS, Math.max(0, num));
}

function parseEarning(value: string): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(MAX_RULE_DAYS, Math.max(0, Math.round(num * 100) / 100));
}

export const LeaveTypeEarningRulesTable: React.FC<LeaveTypeEarningRulesTableProps> = ({
  rules,
  onChange,
  validation,
  disabled,
}) => {
  const $ui = useAppUiText();

  const updateRule = (id: string, patch: Partial<PartialMonthRule>) => {
    onChange(rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)));
  };

  const changeOperator = (rule: PartialMonthRule, operator: PartialMonthRuleOperator) => {
    updateRule(rule.id, {
      operator,
      min_days: usesLowerBound(operator) ? rule.min_days ?? rule.max_days ?? 0 : null,
      max_days: usesUpperBound(operator) ? rule.max_days ?? rule.min_days ?? MAX_RULE_DAYS : null,
    });
  };

  const addRule = () => {
    const priority = rules.reduce((max, rule) => Math.max(max, rule.priority), 0) + 1;
    onChange([
      ...rules,
      { id: nextRuleId(rules), operator: "gte", min_days: 0, max_days: null, earning: 0, priority, is_active: true },
    ]);
  };

  const removeRule = (id: string) => onChange(rules.filter((rule) => rule.id !== id));

  return (
    <div className="space-y-2.5" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">{$ui("Earning Rules")}</span>
          <p className="text-[12px] text-slate-500">
            {$ui("Based on days worked in the joining or exit month. If rules overlap, the higher priority wins.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(cloneDefaultPartialMonthRules())}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:bg-muted"
          >
            <AppIcon className="ri-refresh-line text-sm" />
            <span>{$ui("Reset to default")}</span>
          </button>
          <button type="button" disabled={disabled} onClick={addRule} className={ADD_BUTTON_CLASS}>
            <AppIcon className="ri-add-circle-line text-sm" />
            <span>{$ui("Add Rule")}</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-border">
        <table className="w-full min-w-[640px] border-collapse text-[13px]">
          <thead>
            <tr className="bg-[#fafafa] text-left text-xs text-slate-800 dark:bg-muted dark:text-slate-200">
              <th className="w-10 border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">{$ui("No.")}</th>
              <th className="border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">{$ui("Days Worked")}</th>
              <th className="w-24 border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">{$ui("Min")}</th>
              <th className="w-24 border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">{$ui("Max")}</th>
              <th className="w-28 border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">{$ui("Earns (days)")}</th>
              <th className="w-24 border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">{$ui("Priority")}</th>
              <th className="w-20 border-b border-slate-200 px-3 py-2 font-semibold dark:border-border">{$ui("Active")}</th>
              <th className="w-12 border-b border-slate-200 px-3 py-2 dark:border-border" />
            </tr>
          </thead>
          <tbody>
            {rules.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-3 text-center text-[13px] text-slate-500">
                  {$ui("No rules yet. Add one or reset to the default.")}
                </td>
              </tr>
            ) : (
              rules.map((rule, index) => {
                const rowLabel = `${$ui("Rule")} ${index + 1}`;
                return (
                  <tr key={rule.id} className={`border-b border-slate-100 last:border-b-0 dark:border-border ${rule.is_active ? "" : "opacity-60"}`}>
                    <td className="px-3 py-2 text-slate-800 dark:text-slate-200">{index + 1}</td>
                    <td className="px-3 py-2">
                      <FormSelect
                        value={rule.operator}
                        disabled={disabled}
                        ariaLabel={`${rowLabel} ${$ui("condition")}`}
                        onChange={(val) => changeOperator(rule, val as PartialMonthRuleOperator)}
                        className="h-8 min-w-[64px] rounded-md px-2"
                        options={PARTIAL_MONTH_OPERATOR_OPTIONS}
                      />
                    </td>
                    <td className="px-3 py-2">
                      {usesLowerBound(rule.operator) ? (
                        <input
                          type="number"
                          min={0}
                          max={MAX_RULE_DAYS}
                          step={1}
                          disabled={disabled}
                          value={rule.min_days ?? ""}
                          aria-label={`${rowLabel} ${$ui("minimum days")}`}
                          onChange={(e) => updateRule(rule.id, { min_days: parseDays(e.target.value) })}
                          className={CELL_INPUT_CLASS}
                        />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {usesUpperBound(rule.operator) ? (
                        <input
                          type="number"
                          min={0}
                          max={MAX_RULE_DAYS}
                          step={1}
                          disabled={disabled}
                          value={rule.max_days ?? ""}
                          aria-label={`${rowLabel} ${$ui("maximum days")}`}
                          onChange={(e) => updateRule(rule.id, { max_days: parseDays(e.target.value) })}
                          className={CELL_INPUT_CLASS}
                        />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        max={MAX_RULE_DAYS}
                        step={0.25}
                        disabled={disabled}
                        value={rule.earning}
                        aria-label={`${rowLabel} ${$ui("earning")}`}
                        onChange={(e) => updateRule(rule.id, { earning: parseEarning(e.target.value) })}
                        className={CELL_INPUT_CLASS}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={1}
                        max={999}
                        step={1}
                        disabled={disabled}
                        value={rule.priority}
                        aria-label={`${rowLabel} ${$ui("priority")}`}
                        onChange={(e) =>
                          updateRule(rule.id, { priority: Math.min(999, Math.max(1, Math.round(Number(e.target.value)) || 1)) })
                        }
                        className={CELL_INPUT_CLASS}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={rule.is_active}
                        disabled={disabled}
                        aria-label={`${rowLabel} ${$ui("active")}`}
                        onChange={(e) => updateRule(rule.id, { is_active: e.target.checked })}
                        className="size-[15px] cursor-pointer rounded border-slate-300 accent-[#2F80C8] disabled:cursor-not-allowed"
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => removeRule(rule.id)}
                        aria-label={`${$ui("Remove")} ${rowLabel}`}
                        title={$ui("Remove")}
                        className="cursor-pointer text-slate-500 transition-colors hover:text-rose-500 disabled:cursor-not-allowed"
                      >
                        <AppIcon className="ri-delete-bin-line text-sm" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {validation.errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
          {validation.errors.map((message) => (
            <li key={`${message.text}-${JSON.stringify(message.values ?? {})}`} className="flex items-start gap-1.5">
              <AppIcon className="ri-error-warning-line mt-0.5 text-sm" />
              <span>{$ui(message.text, message.values)}</span>
            </li>
          ))}
        </ul>
      )}
      {validation.warnings.length > 0 && (
        <ul className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          {validation.warnings.map((message) => (
            <li key={`${message.text}-${JSON.stringify(message.values ?? {})}`} className="flex items-start gap-1.5">
              <AppIcon className="ri-information-line mt-0.5 text-sm" />
              <span>{$ui(message.text, message.values)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
