import React from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import {
  resolveLeaveTypePolicyConfig,
  type LeaveTypeSetting,
} from "../../services/leaveSettingsService";

interface LeaveTypeRuleModalProps {
  type: LeaveTypeSetting;
  onClose: () => void;
}

export const LeaveTypeRuleModal: React.FC<LeaveTypeRuleModalProps> = ({ type, onClose }) => {
  const $ui = useAppUiText();
  return (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-100">
          <div className="bg-white border border-border rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-primary text-primary-foreground font-mono font-bold text-xs">
                  {type.code}
                </span>
                <h3 className="font-bold text-sm text-foreground">{$ui("Leave Entitlement Rule")}</h3>
              </div>
              <button
                type="button"
                onClick={() => onClose()}
                className="w-7 h-7 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
              >
                <i className="ri-close-line text-lg" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="font-medium text-muted-foreground">{$ui("Leave Type Name:")}</span>
                <p className="font-bold text-sm text-foreground mt-0.5">
                  {type.name}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 rounded-xl bg-muted border border-border">
                  <span className="text-[10.5px] text-muted-foreground font-medium">{$ui("Period Type")}</span>
                  <p className="font-bold text-foreground capitalize mt-0.5">
                    {type.period_type}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-muted border border-border">
                  <span className="text-[10.5px] text-muted-foreground font-medium">{$ui("Rate Multiplier")}</span>
                  <p className="font-bold text-foreground mt-0.5">
                    {type.rate}x
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-muted border border-border space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{$ui("Gender Eligibility:")}</span>
                  <span className="font-bold capitalize text-foreground">
                    {type.eligible_for === "both" ? $ui("All Genders") : $ui("{{value0}} Only", { value0: (type.eligible_for) })}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{$ui("Medical Attachment Required:")}</span>
                  <span className="font-bold text-foreground">
                    {type.require_attachment ? $ui("Yes (Mandatory)") : $ui("Optional")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{$ui("Advance Notice Required:")}</span>
                  <span className="font-bold text-foreground">
                    {type.request_in_advance ? $ui("Yes") : $ui("No")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{$ui("Restricted Contracts:")}</span>
                  <span className="font-bold text-foreground">
                    {type.excluded_contract_types?.length
                      ? type.excluded_contract_types.join(", ")
                      : $ui("None (All Allowed)")}
                  </span>
                </div>
                {(() => {
                  const cfg = resolveLeaveTypePolicyConfig(type);
                  let carryOverText = $ui("Disabled");
                  if (cfg.allow_carry_over) {
                    if (cfg.carry_over_expire_type === "specific_month") {
                      carryOverText = `${cfg.max_carry_over_days}d · ${cfg.carry_over_expire_months}m expiry`;
                    } else {
                      carryOverText = `${cfg.max_carry_over_days}d · ${$ui("No expiry")}`;
                    }
                  }
                  return (
                    <>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{$ui("Balance / Negative:")}</span>
                        <span className="font-bold text-foreground capitalize">
                          {cfg.balance_type} · {cfg.allow_negative_balance ? $ui("Negative Allowed") : $ui("No Negative")}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{$ui("Pro-rate:")}</span>
                        <span className="font-bold text-foreground">
                          {cfg.allow_prorate
                            ? `${$ui("Day In Month")}: ${cfg.prorate_template === "manual" ? `${cfg.prorate_manual_days} ${$ui("Day")}` : cfg.prorate_template.replace("_", " ")} · ${$ui("Actual Working Day")}: ${cfg.actual_working_day_mode.replace("_", " ")}`
                            : $ui("Disabled")}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{$ui("Carry-Forward:")}</span>
                        <span className="font-bold text-foreground">{carryOverText}</span>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => onClose()}
                className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs cursor-pointer"
              >
                {$ui("Close")}
              </button>
            </div>
          </div>
        </div>
  );
};
