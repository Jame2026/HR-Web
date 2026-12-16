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
          <input
            id="max-carry-over-days"
            name="max_carry_over_days"
            type="number"
            step="0.5"
            min={0}
            max={365}
            disabled={disabled}
            value={policyConfig.max_carry_over_days}
            onChange={(e) => updatePolicy({ max_carry_over_days: Math.max(0, Number(e.target.value) || 0) })}
            className={FORM_INPUT_SM_CLASS}
          />
        </FormRow>

        <FormRow label="Minimum Balance Required" htmlFor="carry-over-min-balance">
          <input
            id="carry-over-min-balance"
            name="carry_over_min_balance"
            type="number"
            step="0.5"
            min={0}
            max={365}
            disabled={disabled}
            value={policyConfig.carry_over_min_balance}
            onChange={(e) => updatePolicy({ carry_over_min_balance: Math.max(0, Number(e.target.value) || 0) })}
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
            <input
              id="carry-over-expire-months"
              name="carry_over_expire_months"
              type="number"
              min={1}
              max={24}
              disabled={disabled || policyConfig.carry_over_expire_type === "never"}
              value={policyConfig.carry_over_expire_months}
              onChange={(e) => updatePolicy({ carry_over_expire_months: Math.max(1, Number(e.target.value) || 3) })}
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
