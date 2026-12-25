import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  ActualWorkingDayMode,
  LeaveTypePolicyConfig,
  PartialMonthMethod,
  ProrateTemplate,
} from "../../services/leaveSettingsService";
import type { PartialMonthRuleValidation } from "../../utils/leavePartialMonthRules";
import {
  CheckboxField,
  ContractTypeTable,
  FORM_INPUT_SM_CLASS,
  FormSelect,
  LeaveTypeSectionCard,
  RadioGroupField,
} from "./LeaveTypeFormControls";
import { LeaveTypeEarningRulesTable } from "./LeaveTypeEarningRulesTable";
import { LeaveTypeWorkingWeekField } from "./LeaveTypeWorkingWeekField";
import { LeaveTypeNumberInput } from "./LeaveTypeNumberInput";

interface LeaveTypeProrateSectionProps {
  policyConfig: LeaveTypePolicyConfig;
  updatePolicy: (patch: Partial<LeaveTypePolicyConfig>) => void;
  ruleValidation: PartialMonthRuleValidation;
  isAnnual?: boolean;
}

const ANNUAL_LEAVE_RULES = [
  "Every completed month of service from the joining date earns 1.5 days.",
  "The calendar days after the last completed month earn: 15 or fewer = 0, 16 to 21 = 1, 22 or more = 1.5.",
  "Internship contracts earn Annual Leave under the same rule.",
];

const PARTIAL_MONTH_METHOD_OPTIONS: ReadonlyArray<{ value: PartialMonthMethod; label: string; hint: string }> = [
  { value: "proportional", label: "Proportional", hint: "Monthly entitlement × days worked ÷ days in the month." },
  { value: "earning_rules", label: "Earning rules", hint: "Earns the amount of the rule that matches the days worked." },
  { value: "full_month", label: "Full month", hint: "Any day worked earns the full month." },
  { value: "none", label: "Nothing", hint: "Partial months earn nothing." },
];

export const LeaveTypeProrateSection: React.FC<LeaveTypeProrateSectionProps> = ({
  policyConfig,
  updatePolicy,
  ruleValidation,
  isAnnual = false,
}) => {
  const $ui = useAppUiText();
  const disabled = !policyConfig.allow_prorate;
  const selectedMethod = PARTIAL_MONTH_METHOD_OPTIONS.find((option) => option.value === policyConfig.partial_month_method);
  const usesWorkingWeek =
    policyConfig.prorate_template === "actual_shift" || policyConfig.actual_working_day_mode === "actual_shift";

  return (
    <LeaveTypeSectionCard id="section-prorate" title="Pro-Rate">
      <div className="space-y-5">
        {isAnnual ? (
          <ul className="list-disc space-y-1.5 pl-5 text-[13px] text-slate-700 dark:text-slate-300">
            {ANNUAL_LEAVE_RULES.map((rule) => (
              <li key={rule}>{$ui(rule)}</li>
            ))}
          </ul>
        ) : (
          <CheckboxField
            id="leave-type-allow-prorate"
            label="Pro-rate joining and exit months"
            checked={policyConfig.allow_prorate}
            onChange={(val) => updatePolicy({ allow_prorate: val })}
          />
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          <ContractTypeTable
            label="Entitled contract types"
            emptyText="All contract types"
            selectId="leave-type-entitlement-eligible-contract"
            contracts={policyConfig.eligible_entitlement_contract_types}
            onChange={(next) => updatePolicy({ eligible_entitlement_contract_types: next })}
          />
          <ContractTypeTable
            label="Contract types with no entitlement"
            selectId="leave-type-entitlement-excluded-contract"
            contracts={policyConfig.excluded_entitlement_contract_types}
            onChange={(next) => updatePolicy({ excluded_entitlement_contract_types: next })}
          />
        </div>

        {!isAnnual && (
        <>
        <div className="space-y-4">
          <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
            {$ui("Day Counting")}
          </h3>

          <RadioGroupField
            label="Days in a Month"
            name="leave-type-prorate-template"
            value={policyConfig.prorate_template}
            disabled={disabled}
            onChange={(val) => {
              const template = val as ProrateTemplate;
              updatePolicy(
                template === "manual"
                  ? { prorate_template: template }
                  : { prorate_template: template, actual_working_day_mode: template }
              );
            }}
            options={[
              { value: "actual_shift", label: "Working days" },
              { value: "actual_calendar", label: "Calendar days" },
              { value: "manual", label: "Fixed number" },
            ]}
          />

          {policyConfig.prorate_template === "manual" && (
            <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-5">
              <span aria-hidden="true" className="hidden shrink-0 md:block md:w-[210px]" />
              <div className="inline-flex w-fit items-center">
                <LeaveTypeNumberInput
                  allowDecimal={false}
                  id="prorate-manual-days"
                  min={1}
                  max={31}
                  disabled={disabled}
                  value={policyConfig.prorate_manual_days}
                  onCommit={(raw) => {
                    const days = Math.min(31, Math.max(1, Number(raw) || 26));
                    updatePolicy({ prorate_manual_days: days });
                  }}
                  aria-label={$ui("Days in a Month")}
                  className="h-9 w-24 rounded-l-lg border border-r-0 border-slate-300 bg-white px-3 text-[13px] text-slate-800 focus:border-[#2F80C8] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 dark:border-border dark:bg-background"
                />
                <span className="inline-flex h-9 items-center rounded-r-lg border border-slate-300 px-3 text-[13px] text-slate-700 dark:border-border dark:text-slate-300">
                  {$ui("days")}
                </span>
              </div>
            </div>
          )}

          {policyConfig.prorate_template === "manual" ? (
            <RadioGroupField
              label="Days Worked"
              name="leave-type-actual-working-day"
              value={policyConfig.actual_working_day_mode}
              disabled={disabled}
              onChange={(val) => updatePolicy({ actual_working_day_mode: val as ActualWorkingDayMode })}
              options={[
                { value: "actual_shift", label: "Working days" },
                { value: "actual_calendar", label: "Calendar days" },
              ]}
            />
          ) : (
            <p className="text-[12px] text-slate-500 md:pl-[230px]">
              {$ui(
                policyConfig.prorate_template === "actual_shift"
                  ? "Days worked are counted in working days too, so a full month always earns the full amount."
                  : "Days worked are counted in calendar days too, so a full month always earns the full amount."
              )}
            </p>
          )}

          {usesWorkingWeek && (
            <LeaveTypeWorkingWeekField
              value={policyConfig.working_week}
              disabled={disabled}
              onChange={(week) => updatePolicy({ working_week: week })}
            />
          )}
        </div>

        <div className="space-y-3">
          <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-5">
            <h3 className="shrink-0 text-[13px] font-semibold text-slate-800 dark:text-slate-200 md:w-[210px] md:text-right">
              {$ui("Partial Months")}
            </h3>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-end md:pl-[210px] md:gap-6">
            <div className="space-y-1">
              <label htmlFor="monthly-prorate-from-day" className="block text-[12px] text-slate-600">
                {$ui("From Day")}
              </label>
              <LeaveTypeNumberInput
                allowDecimal={false}
                id="monthly-prorate-from-day"
                min={1}
                max={31}
                disabled={disabled}
                value={policyConfig.monthly_prorate_from_day}
                onCommit={(raw) => {
                  const from = Math.min(31, Math.max(1, Number(raw) || 1));
                  updatePolicy({
                    monthly_prorate_from_day: from,
                    monthly_prorate_to_day: Math.max(from, policyConfig.monthly_prorate_to_day),
                  });
                }}
                className={FORM_INPUT_SM_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="monthly-prorate-to-day" className="block text-[12px] text-slate-600">
                {$ui("To Day")}
              </label>
              <LeaveTypeNumberInput
                allowDecimal={false}
                id="monthly-prorate-to-day"
                min={policyConfig.monthly_prorate_from_day}
                max={31}
                disabled={disabled}
                value={policyConfig.monthly_prorate_to_day}
                onCommit={(raw) => {
                  const to = Math.min(31, Math.max(policyConfig.monthly_prorate_from_day, Number(raw) || 31));
                  updatePolicy({ monthly_prorate_to_day: to });
                }}
                className={FORM_INPUT_SM_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="partial-month-method" className="block text-[12px] text-slate-600">
                {$ui("Earning")}
              </label>
              <FormSelect
                id="partial-month-method"
                disabled={disabled}
                value={policyConfig.partial_month_method}
                onChange={(val) => updatePolicy({ partial_month_method: val as PartialMonthMethod })}
                className="max-w-[220px]"
                options={PARTIAL_MONTH_METHOD_OPTIONS}
              />
            </div>
          </div>
          {selectedMethod && (
            <p className="text-[12px] text-slate-500 md:pl-[210px]">{$ui(selectedMethod.hint)}</p>
          )}
        </div>

        {policyConfig.partial_month_method === "earning_rules" && (
          <LeaveTypeEarningRulesTable
            rules={policyConfig.partial_month_rules}
            onChange={(next) => updatePolicy({ partial_month_rules: next })}
            validation={ruleValidation}
            disabled={disabled}
          />
        )}
        </>
        )}
      </div>
    </LeaveTypeSectionCard>
  );
};
