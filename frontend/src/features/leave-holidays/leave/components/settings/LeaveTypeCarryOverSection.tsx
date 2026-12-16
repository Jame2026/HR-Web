import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  CarryOverExpireType,
  LeaveTypePolicyConfig,
} from "../../services/leaveSettingsService";
import {
  CheckboxField,
  FORM_INPUT_SM_CLASS,
  FormRow,
  FormSelect,
  LeaveTypeSectionCard,
} from "./LeaveTypeFormControls";
import { LeaveTypeNumberInput } from "./LeaveTypeNumberInput";

interface LeaveTypeCarryOverSectionProps {
  policyConfig: LeaveTypePolicyConfig;
  updatePolicy: (patch: Partial<LeaveTypePolicyConfig>) => void;
}

export const LeaveTypeCarryOverSection: React.FC<LeaveTypeCarryOverSectionProps> = ({
  policyConfig,
  updatePolicy,
}) => {
  const $ui = useAppUiText();
  const disabled = !policyConfig.allow_carry_over;

  return (
    <LeaveTypeSectionCard id="section-carry-over" title="Carry Forward">
      <div className="space-y-4">
        <CheckboxField
          id="leave-type-allow-carry-over"
          label="Allow unused leave to carry forward"
          checked={policyConfig.allow_carry_over}
          onChange={(val) => updatePolicy({ allow_carry_over: val })}
        />

        <FormRow label="Maximum Days" htmlFor="max-carry-over-days">
          <LeaveTypeNumberInput
            id="max-carry-over-days"
            name="max_carry_over_days"
            min={0}
            max={365}
            disabled={disabled}
            value={policyConfig.max_carry_over_days}
            onCommit={(raw) => updatePolicy({ max_carry_over_days: Math.max(0, Number(raw) || 0) })}
            className={FORM_INPUT_SM_CLASS}
          />
        </FormRow>

        <FormRow label="Minimum Balance Required" htmlFor="carry-over-min-balance">
          <LeaveTypeNumberInput
            id="carry-over-min-balance"
            name="carry_over_min_balance"
            min={0}
            max={365}
            disabled={disabled}
            value={policyConfig.carry_over_min_balance}
            onCommit={(raw) => updatePolicy({ carry_over_min_balance: Math.max(0, Number(raw) || 0) })}
            className={FORM_INPUT_SM_CLASS}
          />
        </FormRow>

        <FormRow label="Expiry" required htmlFor="carry-over-expire-type">
          <FormSelect
            id="carry-over-expire-type"
            disabled={disabled}
            value={policyConfig.carry_over_expire_type}
            onChange={(val) => updatePolicy({ carry_over_expire_type: val as CarryOverExpireType })}
            className="max-w-[220px]"
            options={[
              { value: "specific_month", label: "After a set number of months" },
              { value: "never", label: "Never" },
            ]}
          />
        </FormRow>

        <FormRow label="Expires After" htmlFor="carry-over-expire-months">
          <div className="flex items-center gap-2.5">
            <LeaveTypeNumberInput
              allowDecimal={false}
              id="carry-over-expire-months"
              name="carry_over_expire_months"
              min={1}
              max={24}
              disabled={disabled || policyConfig.carry_over_expire_type === "never"}
              value={policyConfig.carry_over_expire_months}
              onCommit={(raw) => updatePolicy({ carry_over_expire_months: Math.max(1, Number(raw) || 3) })}
              className={FORM_INPUT_SM_CLASS}
            />
            <span className="text-[13px] text-slate-700 dark:text-slate-300">
              {$ui("month(s) into the new leave year")}
            </span>
          </div>
        </FormRow>
      </div>
    </LeaveTypeSectionCard>
  );
};
