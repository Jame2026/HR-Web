import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  CarryOverExpireType,
  LeaveTypePolicyConfig,
} from "../../services/leaveSettingsService";
import {
  CheckboxField,
  FORM_INPUT_SM_CLASS,
  FORM_SELECT_CLASS,
  FormRow,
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
    <LeaveTypeSectionCard id="section-carry-over" title="LEAVE CARRY-FORWARD INFO">
      <div className="space-y-4">
        <CheckboxField
          id="leave-type-allow-carry-over"
          label="Allowed to Carry Forward"
          checked={policyConfig.allow_carry_over}
          onChange={(val) => updatePolicy({ allow_carry_over: val })}
        />

        <FormRow label="Maximum Carried-Forward Balance" htmlFor="max-carry-over-days">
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

        <FormRow label="If Annual Balance >=" htmlFor="carry-over-min-balance">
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

        <FormRow label="Expire Type" required htmlFor="carry-over-expire-type">
          <select
            id="carry-over-expire-type"
            name="carry_over_expire_type"
            disabled={disabled}
            value={policyConfig.carry_over_expire_type}
            onChange={(e) => updatePolicy({ carry_over_expire_type: e.target.value as CarryOverExpireType })}
            className={`${FORM_SELECT_CLASS} max-w-[220px]`}
          >
            <option value="specific_month">{$ui("Specific Month")}</option>
            <option value="never">{$ui("No Expiration")}</option>
          </select>
        </FormRow>

        <FormRow label="and expired" htmlFor="carry-over-expire-months">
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
              {$ui("month (s) from the beginning of the new leave entitlement period")}
            </span>
          </div>
        </FormRow>
      </div>
    </LeaveTypeSectionCard>
  );
};
