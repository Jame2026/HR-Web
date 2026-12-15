import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type {
  LeaveTypePolicyConfig,
  MonthlyProrateEarning,
  ProrateTemplate,
} from "../../services/leaveSettingsService";
import {
  ContractChipPicker,
  FORM_INPUT_CLASS,
  FORM_SELECT_CLASS,
  FormFieldBlock,
  LeaveTypeSectionCard,
  ToggleField,
} from "./LeaveTypeFormControls";

interface LeaveTypeProrateSectionProps {
  policyConfig: LeaveTypePolicyConfig;
  updatePolicy: (patch: Partial<LeaveTypePolicyConfig>) => void;
}

export const LeaveTypeProrateSection: React.FC<LeaveTypeProrateSectionProps> = ({
  policyConfig,
  updatePolicy,
}) => {
  const $ui = useAppUiText();

  return (
    <LeaveTypeSectionCard
      id="section-prorate"
      title="Leave Pro-Rate Info"
      subtitle="Calculate entitlement based on actual working period"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ToggleField
            id="leave-type-allow-prorate"
            label="Allow for Pro-Rate"
            checked={policyConfig.allow_prorate}
            onChange={(val) => updatePolicy({ allow_prorate: val })}
          />

          <ToggleField
            id="leave-type-yearly-entitlement"
            label="Is Yearly Leave Balance Entitlement"
            checked={policyConfig.is_yearly_entitlement}
            onChange={(val) => updatePolicy({ is_yearly_entitlement: val })}
          />

          <FormFieldBlock label="Pro-Rate Template" htmlFor="leave-type-prorate-template">
            <select
              id="leave-type-prorate-template"
              name="prorate_template"
              value={policyConfig.prorate_template}
              disabled={!policyConfig.allow_prorate}
              onChange={(e) => updatePolicy({ prorate_template: e.target.value as ProrateTemplate })}
              className={`${FORM_SELECT_CLASS} disabled:opacity-50`}
            >
              <option value="actual_calendar">{$ui("Actual Calendar")}</option>
              <option value="actual_shift">{$ui("Actual Shift")}</option>
              <option value="manual">{$ui("Manual")}</option>
            </select>
          </FormFieldBlock>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ContractChipPicker
            label="Exclude These Contract Types for Entitlement"
            selectId="leave-type-entitlement-excluded-contract"
            contracts={policyConfig.excluded_entitlement_contract_types}
            onChange={(next) => updatePolicy({ excluded_entitlement_contract_types: next })}
          />

          {policyConfig.allow_prorate && (
            <div className="grid grid-cols-3 gap-3">
              <FormFieldBlock label="From Day" htmlFor="monthly-prorate-from-day">
                <input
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
                  className={FORM_INPUT_CLASS}
                />
              </FormFieldBlock>

              <FormFieldBlock label="To Day" htmlFor="monthly-prorate-to-day">
                <input
                  id="monthly-prorate-to-day"
                  type="number"
                  min={policyConfig.monthly_prorate_from_day}
                  max={31}
                  value={policyConfig.monthly_prorate_to_day}
                  onChange={(e) => {
                    const to = Math.min(31, Math.max(policyConfig.monthly_prorate_from_day, Number(e.target.value) || 31));
                    updatePolicy({ monthly_prorate_to_day: to });
                  }}
                  className={FORM_INPUT_CLASS}
                />
              </FormFieldBlock>

              <FormFieldBlock label="Monthly Pro-Rate" htmlFor="monthly-prorate-earning">
                <select
                  id="monthly-prorate-earning"
                  value={policyConfig.monthly_prorate_earning}
                  onChange={(e) => updatePolicy({ monthly_prorate_earning: e.target.value as MonthlyProrateEarning })}
                  className={FORM_SELECT_CLASS}
                >
                  <option value="monthly_entitle">{$ui("Monthly Entitle")}</option>
                  <option value="use_actual">{$ui("Use Actual")}</option>
                  <option value="use_manual">{$ui("Use Manual")}</option>
                </select>
              </FormFieldBlock>
            </div>
          )}
        </div>
      </div>
    </LeaveTypeSectionCard>
  );
};
