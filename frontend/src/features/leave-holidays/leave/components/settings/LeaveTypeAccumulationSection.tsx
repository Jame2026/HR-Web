import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveTypePolicyConfig } from "../../services/leaveSettingsService";
import {
  CheckboxField,
  FORM_INPUT_SM_CLASS,
  FormRow,
  LeaveTypeSectionCard,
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

  return (
    <LeaveTypeSectionCard id="section-accumulation" title="Seniority">
      <div className="space-y-4">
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
