import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  CarryOverExpireType,
  LeaveTypePolicyConfig,
} from "../../services/leaveSettingsService";
import { LeaveFormSection } from "../form/LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { Input } from "@/shared/components/ui/input";

interface LeaveTypeCarryOverSectionProps {
  policyConfig: LeaveTypePolicyConfig;
  updatePolicy: (patch: Partial<LeaveTypePolicyConfig>) => void;
}

const SELECT_CLASS =
  "h-[36px] min-w-0 flex-1 rounded-[6px] border border-slate-200 bg-white px-3 text-sm text-foreground shadow-xs focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";

export const LeaveTypeCarryOverSection: React.FC<LeaveTypeCarryOverSectionProps> = ({
  policyConfig,
  updatePolicy,
}) => {
  const $ui = useAppUiText();

  return (
    <LeaveFormSection title="Leave Carry-Over Info">
      <div className="space-y-4">
        <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
          <input
            type="checkbox"
            name="allow_carry_over"
            checked={policyConfig.allow_carry_over}
            onChange={(e) => updatePolicy({ allow_carry_over: e.target.checked })}
            className="size-4 rounded accent-[#0284c7]"
          />
          <span>{$ui("Allowed to Carry Over")}</span>
        </label>

        {policyConfig.allow_carry_over && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldRow label="Maximum Carried-Over Balance" htmlFor="max-carry-over-days">
              <Input
                id="max-carry-over-days"
                name="max_carry_over_days"
                type="number"
                step="0.5"
                min={0}
                max={365}
                value={policyConfig.max_carry_over_days}
                onChange={(e) => updatePolicy({ max_carry_over_days: Math.max(0, Number(e.target.value) || 0) })}
              />
            </FieldRow>

            <FieldRow label="If Annual Balance >=" htmlFor="carry-over-min-balance">
              <Input
                id="carry-over-min-balance"
                name="carry_over_min_balance"
                type="number"
                step="0.5"
                min={0}
                max={365}
                value={policyConfig.carry_over_min_balance}
                onChange={(e) => updatePolicy({ carry_over_min_balance: Math.max(0, Number(e.target.value) || 0) })}
              />
            </FieldRow>

            <FieldRow label="Expire Type" htmlFor="carry-over-expire-type">
              <select
                id="carry-over-expire-type"
                name="carry_over_expire_type"
                value={policyConfig.carry_over_expire_type}
                onChange={(e) => updatePolicy({ carry_over_expire_type: e.target.value as CarryOverExpireType })}
                className={SELECT_CLASS}
              >
                <option value="specific_month">{$ui("Specific Month")}</option>
                <option value="never">{$ui("No Expiration")}</option>
              </select>
            </FieldRow>

            {policyConfig.carry_over_expire_type === "specific_month" && (
              <FieldRow label="Expired (Months)" htmlFor="carry-over-expire-months">
                <Input
                  id="carry-over-expire-months"
                  name="carry_over_expire_months"
                  type="number"
                  min={1}
                  max={24}
                  value={policyConfig.carry_over_expire_months}
                  onChange={(e) => updatePolicy({ carry_over_expire_months: Math.max(1, Number(e.target.value) || 3) })}
                />
              </FieldRow>
            )}
          </div>
        )}
      </div>
    </LeaveFormSection>
  );
};
