import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  LeaveTypePolicyConfig,
  ProbationEarlyExitTreatment,
} from "../../services/leaveSettingsService";
import { CheckboxField, FORM_INPUT_SM_CLASS, FormRow, LeaveTypeSectionCard, RadioGroupField } from "./LeaveTypeFormControls";
import { LeaveTypeNumberInput } from "./LeaveTypeNumberInput";

interface LeaveTypeProbationSectionProps {
  policyConfig: LeaveTypePolicyConfig;
  updatePolicy: (patch: Partial<LeaveTypePolicyConfig>) => void;
}

const EARLY_EXIT_HINTS: Record<ProbationEarlyExitTreatment, string> = {
  forfeit: "Pending leave is dropped.",
  credit: "Pending leave is credited up to the last working day.",
  manual: "Nothing is credited automatically. HR reviews and adjusts.",
};

export const LeaveTypeProbationSection: React.FC<LeaveTypeProbationSectionProps> = ({
  policyConfig,
  updatePolicy,
}) => {
  const $ui = useAppUiText();
  const requireConfirmation = policyConfig.require_probation_confirmation;
  const retroactive = policyConfig.retroactive_probation_accrual;

  return (
    <LeaveTypeSectionCard id="section-probation" title="Probation">
      <div className="space-y-4">
        <CheckboxField
          id="leave-type-require-confirmation"
          label="Block leave during probation"
          checked={requireConfirmation}
          onChange={(val) => updatePolicy({ require_probation_confirmation: val })}
        />
        <p className={`text-[12px] md:pl-[230px] ${requireConfirmation ? "text-amber-700" : "text-slate-500"}`}>
          {requireConfirmation
            ? $ui("Employees without a confirmation date have 0 usable days. What they earn is shown as pending.")
            : $ui("Employees can use leave from their joining date.")}
        </p>

        {requireConfirmation && (
          <FormRow label="Probation Length" htmlFor="leave-type-probation-length">
            <div className="flex flex-wrap items-center gap-3">
              <LeaveTypeNumberInput
                id="leave-type-probation-length"
                allowDecimal={false}
                min={0}
                max={24}
                value={policyConfig.probation_length_months}
                onCommit={(raw) => {
                  const months = Number(raw);
                  updatePolicy({
                    probation_length_months:
                      raw.trim() === "" || !Number.isFinite(months)
                        ? policyConfig.probation_length_months
                        : Math.min(24, Math.max(0, Math.round(months))),
                  });
                }}
                className={FORM_INPUT_SM_CLASS}
              />
              <span className="text-[13px] text-slate-700 dark:text-slate-300">{$ui("month(s) after joining")}</span>
            </div>
            <p className="mt-1 text-[12px] text-slate-500">
              {policyConfig.probation_length_months > 0
                ? $ui("Employees without a confirmation date are confirmed automatically after this. A date set by HR always wins.")
                : $ui("0 means HR must set a confirmation date for each employee.")}
            </p>
          </FormRow>
        )}

        <CheckboxField
          id="leave-type-retroactive-probation"
          label="Credit probation months on confirmation"
          checked={retroactive}
          disabled={!requireConfirmation}
          onChange={(val) => updatePolicy({ retroactive_probation_accrual: val })}
        />
        <p className="text-[12px] text-slate-500 md:pl-[230px]">
          {retroactive
            ? $ui("Every month since the joining date is credited once.")
            : $ui("Leave starts accruing on the confirmation date.")}
        </p>

        <RadioGroupField
          label="Exit During Probation"
          name="leave-type-probation-early-exit"
          value={policyConfig.probation_early_exit}
          disabled={!requireConfirmation || !retroactive}
          onChange={(val) => updatePolicy({ probation_early_exit: val as ProbationEarlyExitTreatment })}
          options={[
            { value: "forfeit", label: "Forfeit" },
            { value: "credit", label: "Credit" },
            { value: "manual", label: "HR decides" },
          ]}
        />
        <p className="text-[12px] text-slate-500 md:pl-[230px]">
          {requireConfirmation && retroactive
            ? $ui(EARLY_EXIT_HINTS[policyConfig.probation_early_exit])
            : $ui("Nothing is pending, so this doesn't apply.")}
        </p>
      </div>
    </LeaveTypeSectionCard>
  );
};
