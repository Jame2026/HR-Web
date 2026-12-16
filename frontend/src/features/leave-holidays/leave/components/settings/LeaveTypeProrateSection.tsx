import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  ActualWorkingDayMode,
  LeaveTypePolicyConfig,
  MonthlyProrateEarning,
  ProrateTemplate,
} from "../../services/leaveSettingsService";
import {
  CheckboxField,
  ContractTypeTable,
  FORM_INPUT_SM_CLASS,
  FORM_SELECT_CLASS,
  LeaveTypeSectionCard,
  RadioGroupField,
} from "./LeaveTypeFormControls";

interface LeaveTypeProrateSectionProps {
  policyConfig: LeaveTypePolicyConfig;
  updatePolicy: (patch: Partial<LeaveTypePolicyConfig>) => void;
}

export const LeaveTypeProrateSection: React.FC<LeaveTypeProrateSectionProps> = ({
  policyConfig,
  updatePolicy,
}) => {
  const $ui = useAppUiText();
  const disabled = !policyConfig.allow_prorate;

  return (
    <LeaveTypeSectionCard id="section-prorate" title="LEAVE PRO-RATE INFO">
      <div className="space-y-5">
        <CheckboxField
          id="leave-type-allow-prorate"
          label="Allow for Pro-Rate"
          checked={policyConfig.allow_prorate}
          onChange={(val) => updatePolicy({ allow_prorate: val })}
        />

        <ContractTypeTable
          label="Exclude These Contract Types for Entitlement"
          selectId="leave-type-entitlement-excluded-contract"
          contracts={policyConfig.excluded_entitlement_contract_types}
          onChange={(next) => updatePolicy({ excluded_entitlement_contract_types: next })}
        />

        <CheckboxField
          id="leave-type-yearly-entitlement"
          label="Is yearly leave balance entitlement"
          checked={policyConfig.is_yearly_entitlement}
          onChange={(val) => updatePolicy({ is_yearly_entitlement: val })}
        />

        <div className="space-y-4">
          <h3 className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
            {$ui("Pro-rate Template")}
          </h3>

          <RadioGroupField
            label="Day In Month"
            name="leave-type-prorate-template"
            value={policyConfig.prorate_template}
            disabled={disabled}
            onChange={(val) => updatePolicy({ prorate_template: val as ProrateTemplate })}
            options={[
              { value: "actual_shift", label: "Actual Shift" },
              { value: "actual_calendar", label: "Actual Calendar" },
              { value: "manual", label: "Manual" },
            ]}
          />

          {policyConfig.prorate_template === "manual" && (
            <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-5">
              <span aria-hidden="true" className="hidden shrink-0 md:block md:w-[210px]" />
              <div className="inline-flex w-fit items-center">
                <input
                  id="prorate-manual-days"
                  type="number"
                  min={1}
                  max={31}
                  disabled={disabled}
                  value={policyConfig.prorate_manual_days}
                  onChange={(e) => {
                    const days = Math.min(31, Math.max(1, Number(e.target.value) || 26));
                    updatePolicy({ prorate_manual_days: days });
                  }}
                  aria-label={$ui("Day In Month")}
                  className="h-9 w-24 rounded-l-lg border border-r-0 border-slate-300 bg-white px-3 text-[13px] text-slate-800 focus:border-[#2F80C8] focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400 dark:border-border dark:bg-background"
                />
                <span className="inline-flex h-9 items-center rounded-r-lg border border-slate-300 px-3 text-[13px] text-slate-700 dark:border-border dark:text-slate-300">
                  {$ui("Day")}
                </span>
              </div>
            </div>
          )}

          <RadioGroupField
            label="Actual Working Day"
            name="leave-type-actual-working-day"
            value={policyConfig.actual_working_day_mode}
            disabled={disabled}
            onChange={(val) => updatePolicy({ actual_working_day_mode: val as ActualWorkingDayMode })}
            options={[
              { value: "actual_shift", label: "Actual Shift" },
              { value: "actual_calendar", label: "Actual Calendar" },
            ]}
          />
        </div>

        <div className="space-y-3">
          <div className="flex flex-col gap-1.5 md:flex-row md:items-center md:gap-5">
            <h3 className="shrink-0 text-[13px] font-semibold text-slate-800 dark:text-slate-200 md:w-[210px] md:text-right">
              {$ui("Monthly Pro-rate")}
            </h3>
            <span className="text-[12px] text-slate-500">
              {$ui("From day / to day / earning used for monthly pro-rate")}
            </span>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-end md:pl-[210px] md:gap-6">
            <div className="space-y-1">
              <label htmlFor="monthly-prorate-from-day" className="block text-[12px] text-slate-600">
                {$ui("From Day")}
              </label>
              <input
                id="monthly-prorate-from-day"
                type="number"
                min={1}
                max={31}
                disabled={disabled}
                value={policyConfig.monthly_prorate_from_day}
                onChange={(e) => {
                  const from = Math.min(31, Math.max(1, Number(e.target.value) || 1));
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
              <input
                id="monthly-prorate-to-day"
                type="number"
                min={policyConfig.monthly_prorate_from_day}
                max={31}
                disabled={disabled}
                value={policyConfig.monthly_prorate_to_day}
                onChange={(e) => {
                  const to = Math.min(31, Math.max(policyConfig.monthly_prorate_from_day, Number(e.target.value) || 31));
                  updatePolicy({ monthly_prorate_to_day: to });
                }}
                className={FORM_INPUT_SM_CLASS}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="monthly-prorate-earning" className="block text-[12px] text-slate-600">
                {$ui("Earning")}
              </label>
              <select
                id="monthly-prorate-earning"
                disabled={disabled}
                value={policyConfig.monthly_prorate_earning}
                onChange={(e) => updatePolicy({ monthly_prorate_earning: e.target.value as MonthlyProrateEarning })}
                className={`${FORM_SELECT_CLASS} max-w-[180px]`}
              >
                <option value="monthly_entitle">{$ui("Monthly Entitle")}</option>
                <option value="use_actual">{$ui("Use Actual")}</option>
                <option value="use_manual">{$ui("Use Manual")}</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </LeaveTypeSectionCard>
  );
};
