import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  LeaveTypePolicyConfig,
  ProbationEarlyExitTreatment,
} from "../../services/leaveSettingsService";
import { CheckboxField, LeaveTypeSectionCard, RadioGroupField } from "./LeaveTypeFormControls";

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
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-[12px] leading-relaxed text-slate-600 dark:border-border dark:bg-muted/40 dark:text-slate-300">
          {$ui(
            "Joining and exit months follow the pro-rate rules above. Accrual stops on the last working day, and leave already credited is never taken back."
          )}
        </div>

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
