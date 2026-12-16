import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  LeaveTypePolicyConfig,
  MonthlyEntitlementSource,
  RoundingMethod,
} from "../../services/leaveSettingsService";
import {
  CheckboxField,
  FORM_INPUT_SM_CLASS,
  FormRow,
  FormSelect,
  LeaveTypeSectionCard,
  RadioGroupField,
} from "./LeaveTypeFormControls";
import { LeaveTypeNumberInput } from "./LeaveTypeNumberInput";

interface LeaveTypeAccumulationSectionProps {
  policyConfig: LeaveTypePolicyConfig;
  updatePolicy: (patch: Partial<LeaveTypePolicyConfig>) => void;
}

function clampNumber(
  value: string,
  min: number,
  max: number,
  fallback: number,
  decimals = 2,
): number {
  const num = Number(value);
  if (value.trim() === "" || !Number.isFinite(num)) return fallback;
  const factor = 10 ** decimals;
  return Math.min(max, Math.max(min, Math.round(num * factor) / factor));
}

export const LeaveTypeAccumulationSection: React.FC<
  LeaveTypeAccumulationSectionProps
> = ({ policyConfig, updatePolicy }) => {
  const $ui = useAppUiText();
  const usesFixed = policyConfig.monthly_entitlement_source === "fixed";

  return (
    <LeaveTypeSectionCard id="section-accumulation" title="Monthly Accrual">
      <div className="space-y-4">
        <RadioGroupField
          label="Monthly Entitlement"
          name="leave-type-monthly-entitlement-source"
          value={policyConfig.monthly_entitlement_source}
          onChange={(val) =>
            updatePolicy({
              monthly_entitlement_source: val as MonthlyEntitlementSource,
            })
          }
          options={[
            {
              value: "employee_allowance",
              label: "Employee's Annual Leave Days ÷ 12",
            },
            { value: "fixed", label: "Fixed amount" },
          ]}
        />

        {usesFixed && (
          <FormRow
            label="Days per Month"
            htmlFor="fixed-monthly-entitlement-days"
          >
            <div className="flex flex-wrap items-center gap-3">
              <LeaveTypeNumberInput
                id="fixed-monthly-entitlement-days"
                min={0}
                max={31}
                value={policyConfig.fixed_monthly_entitlement_days}
                onCommit={(raw) =>
                  updatePolicy({
                    fixed_monthly_entitlement_days: clampNumber(
                      raw,
                      0,
                      31,
                      policyConfig.fixed_monthly_entitlement_days,
                    ),
                  })
                }
                className={FORM_INPUT_SM_CLASS}
              />
              <span className="text-[12px] text-slate-500">
                {$ui("Earned for each full month.")}
              </span>
            </div>
          </FormRow>
        )}

        <FormRow label="Rounding">
          <div className="flex flex-wrap items-center gap-3">
            <FormSelect
              id="rounding-method"
              ariaLabel={$ui("Rounding method")}
              value={policyConfig.rounding_method}
              onChange={(val) =>
                updatePolicy({ rounding_method: val as RoundingMethod })
              }
              className="max-w-[200px]"
              options={[
                { value: "nearest", label: "Nearest" },
                { value: "up", label: "Round up" },
                { value: "down", label: "Round down" },
                { value: "nearest_half", label: "Nearest half day" },
              ]}
            />
            <FormSelect
              id="rounding-precision"
              ariaLabel={$ui("Decimal places")}
              value={String(policyConfig.rounding_precision)}
              disabled={policyConfig.rounding_method === "nearest_half"}
              onChange={(val) =>
                updatePolicy({ rounding_precision: Number(val) })
              }
              className="max-w-[160px]"
              options={[
                { value: "0", label: "Whole days" },
                { value: "1", label: "1 decimal place" },
                { value: "2", label: "2 decimal places" },
              ]}
            />
          </div>
        </FormRow>

        <CheckboxField
          id="leave-type-seniority-enabled"
          label="Add seniority days"
          checked={policyConfig.seniority_enabled}
          onChange={(val) => updatePolicy({ seniority_enabled: val })}
        />

        {policyConfig.seniority_enabled && (
          <FormRow label="Seniority">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate-700 dark:text-slate-300">
              <span>{$ui("Add")}</span>
              <LeaveTypeNumberInput
                id="seniority-extra-days"
                min={0}
                max={31}
                aria-label={$ui("Extra days")}
                value={policyConfig.seniority_extra_days}
                onCommit={(raw) =>
                  updatePolicy({
                    seniority_extra_days: clampNumber(
                      raw,
                      0,
                      31,
                      policyConfig.seniority_extra_days,
                    ),
                  })
                }
                className={FORM_INPUT_SM_CLASS}
              />
              <span>{$ui("day(s) every")}</span>
              <LeaveTypeNumberInput
                allowDecimal={false}
                id="seniority-every-years"
                min={1}
                max={50}
                aria-label={$ui("Years of service")}
                value={policyConfig.seniority_every_years}
                onCommit={(raw) =>
                  updatePolicy({
                    seniority_every_years: clampNumber(
                      raw,
                      1,
                      50,
                      policyConfig.seniority_every_years,
                      0,
                    ),
                  })
                }
                className={FORM_INPUT_SM_CLASS}
              />
              <span>{$ui("year(s) of service")}</span>
            </div>
          </FormRow>
        )}
      </div>
    </LeaveTypeSectionCard>
  );
};
