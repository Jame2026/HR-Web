import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type {
  LeaveTypePolicyConfig,
  MonthlyProrateEarning,
  ProrateTemplate,
} from "../../services/leaveSettingsService";
import { LeaveFormSection } from "../form/LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Input } from "@/shared/components/ui/input";
import { ContractTypeListEditor } from "./ContractTypeListEditor";

interface LeaveTypeProrateSectionProps {
  policyConfig: LeaveTypePolicyConfig;
  updatePolicy: (patch: Partial<LeaveTypePolicyConfig>) => void;
}

const INPUT_CLASS =
  "h-[36px] min-w-0 flex-1 rounded-[6px] border border-slate-200 bg-white px-3 text-sm text-foreground shadow-xs focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";

export const LeaveTypeProrateSection: React.FC<LeaveTypeProrateSectionProps> = ({
  policyConfig,
  updatePolicy,
}) => {
  const $ui = useAppUiText();
  const [showPicker, setShowPicker] = useState(false);

  return (
    <LeaveFormSection
      title="Leave Pro-Rate Info"
      headerExtra={(
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowPicker((prev) => !prev)}
          aria-expanded={showPicker}
          aria-controls="leave-type-entitlement-contract-picker"
          className="gap-1.5 text-xs font-semibold"
        >
          <AppIcon className="ri-add-line size-3.5" />
          <span>{$ui("Exclude Contract Type")}</span>
        </Button>
      )}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
            <input
              type="checkbox"
              name="allow_prorate"
              checked={policyConfig.allow_prorate}
              onChange={(e) => updatePolicy({ allow_prorate: e.target.checked })}
              className="size-4 rounded accent-[#0284c7]"
            />
            <span>{$ui("Allow for pro-rate")}</span>
          </label>
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium text-foreground sm:min-h-0">
            <input
              type="checkbox"
              name="is_yearly_entitlement"
              checked={policyConfig.is_yearly_entitlement}
              onChange={(e) => updatePolicy({ is_yearly_entitlement: e.target.checked })}
              className="size-4 rounded accent-[#0284c7]"
            />
            <span>{$ui("Is yearly leave balance entitlement")}</span>
          </label>
        </div>

        <ContractTypeListEditor
          label="Exclude these contract types for entitlement:"
          pickerId="leave-type-entitlement-contract-picker"
          selectId="leave-type-entitlement-excluded-contract"
          contracts={policyConfig.excluded_entitlement_contract_types}
          onChange={(next) => updatePolicy({ excluded_entitlement_contract_types: next })}
          showPicker={showPicker}
          onTogglePicker={setShowPicker}
        />

        {policyConfig.allow_prorate && (
          <div className="space-y-3 border-t border-border pt-3">
            <FieldRow label="Pro-rate Template" htmlFor="leave-type-prorate-template">
              <select
                id="leave-type-prorate-template"
                name="prorate_template"
                value={policyConfig.prorate_template}
                onChange={(e) => updatePolicy({ prorate_template: e.target.value as ProrateTemplate })}
                className={INPUT_CLASS}
              >
                <option value="actual_shift">{$ui("Actual Shift")}</option>
                <option value="actual_calendar">{$ui("Actual Calendar")}</option>
                <option value="manual">{$ui("Manual")}</option>
              </select>
            </FieldRow>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">{$ui("Monthly Pro-rate")}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FieldRow label="From Day" htmlFor="monthly-prorate-from-day">
                  <Input
                    id="monthly-prorate-from-day"
                    type="number"
                    min={1}
                    max={31}
                    value={policyConfig.monthly_prorate_from_day}
                    onChange={(e) => {
                      const from = Math.min(31, Math.max(1, Number(e.target.value) || 1));
                      updatePolicy({
                        monthly_prorate_from_day: from,
                        monthly_prorate_to_day: Math.max(from, policyConfig.monthly_prorate_to_day),
                      });
                    }}
                  />
                </FieldRow>
                <FieldRow label="To Day" htmlFor="monthly-prorate-to-day">
                  <Input
                    id="monthly-prorate-to-day"
                    type="number"
                    min={policyConfig.monthly_prorate_from_day}
                    max={31}
                    value={policyConfig.monthly_prorate_to_day}
                    onChange={(e) => {
                      const to = Math.min(31, Math.max(policyConfig.monthly_prorate_from_day, Number(e.target.value) || 31));
                      updatePolicy({ monthly_prorate_to_day: to });
                    }}
                  />
                </FieldRow>
                <FieldRow label="Earning" htmlFor="monthly-prorate-earning">
                  <select
                    id="monthly-prorate-earning"
                    value={policyConfig.monthly_prorate_earning}
                    onChange={(e) => updatePolicy({ monthly_prorate_earning: e.target.value as MonthlyProrateEarning })}
                    className={INPUT_CLASS}
                  >
                    <option value="monthly_entitle">{$ui("Monthly Entitle")}</option>
                    <option value="use_actual">{$ui("Use Actual")}</option>
                    <option value="use_manual">{$ui("Use Manual")}</option>
                  </select>
                </FieldRow>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {$ui("Formula: (Entitlement Balance in Month / Days in Month) x Actual Working Days.")}
              </p>
            </div>
          </div>
        )}
      </div>
    </LeaveFormSection>
  );
};
