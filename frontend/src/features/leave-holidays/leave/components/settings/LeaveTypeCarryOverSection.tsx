import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  CarryOverExpireType,
  LeaveTypePolicyConfig,
} from "../../services/leaveSettingsService";
import {
  FORM_INPUT_CLASS,
  FORM_SELECT_CLASS,
  FormFieldBlock,
  LeaveTypeSectionCard,
  ToggleField,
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
    <LeaveTypeSectionCard
      id="section-carry-over"
      title="Leave Carry-Over Info"
      subtitle="Carry over unused leave to next period"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <ToggleField
          id="leave-type-allow-carry-over"
          label="Allowed to Carry Over"
          checked={policyConfig.allow_carry_over}
          onChange={(val) => updatePolicy({ allow_carry_over: val })}
        />

        <FormFieldBlock label="Maximum Carried-Over Balance" htmlFor="max-carry-over-days">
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
            className={`${FORM_INPUT_CLASS} disabled:opacity-50`}
          />
        </FormFieldBlock>

        <FormFieldBlock label="If Annual Balance >=" htmlFor="carry-over-min-balance">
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
            className={`${FORM_INPUT_CLASS} disabled:opacity-50`}
          />
        </FormFieldBlock>

        <FormFieldBlock label="Expire Type" htmlFor="carry-over-expire-type">
          <select
            id="carry-over-expire-type"
            name="carry_over_expire_type"
            disabled={disabled}
            value={policyConfig.carry_over_expire_type}
            onChange={(e) => updatePolicy({ carry_over_expire_type: e.target.value as CarryOverExpireType })}
            className={`${FORM_SELECT_CLASS} disabled:opacity-50`}
          >
            <option value="specific_month">{$ui("Specific Month")}</option>
            <option value="never">{$ui("No Expiration")}</option>
          </select>
        </FormFieldBlock>

        <FormFieldBlock label="Expired" htmlFor="carry-over-expire-months">
          <div className="flex items-center gap-2">
            <input
              id="carry-over-expire-months"
              name="carry_over_expire_months"
              type="number"
              min={1}
              max={24}
              disabled={disabled || policyConfig.carry_over_expire_type === "never"}
              value={policyConfig.carry_over_expire_months}
              onChange={(e) => updatePolicy({ carry_over_expire_months: Math.max(1, Number(e.target.value) || 3) })}
              className={`${FORM_INPUT_CLASS} disabled:opacity-50`}
            />
            <span className="shrink-0 text-xs text-muted-foreground">{$ui("month(s)")}</span>
          </div>
        </FormFieldBlock>
      </div>
    </LeaveTypeSectionCard>
  );
};
