import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useMemo, useState } from "react";
import {
  getLeaveTypeSlug,
  resolveLeaveTypePolicyConfig,
  type LeaveEligibility,
  type LeaveTypePolicyConfig,
  type LeaveTypeSetting,
} from "../../services/leaveSettingsService";
import { validatePartialMonthRules } from "../../utils/leavePartialMonthRules";
import { LeaveTypeInfoSection } from "./LeaveTypeInfoSection";
import { LeaveTypeConditionSection } from "./LeaveTypeConditionSection";
import { LeaveTypeContractRulesSection } from "./LeaveTypeContractRulesSection";
import { LeaveTypeProrateSection } from "./LeaveTypeProrateSection";
import { LeaveTypeAccumulationSection } from "./LeaveTypeAccumulationSection";
import { LeaveTypeProbationSection } from "./LeaveTypeProbationSection";
import { LeaveTypeProratePreview } from "./LeaveTypeProratePreview";
import { LeaveTypeCarryOverSection } from "./LeaveTypeCarryOverSection";
import { LeaveFormShell } from "../form/LeaveFormShell";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DEFAULT_LEAVE_COLOR } from "../../utils/leaveTypeStyle";

interface LeaveTypeFormProps {
  initialData?: LeaveTypeSetting | null;
  onSave: (data: Omit<LeaveTypeSetting, "id"> & { id?: string }) => Promise<boolean>;
  onBack: () => void;
  saving: boolean;
}

const FORM_ID = "leave-type-policy-form";

export const LeaveTypeForm: React.FC<LeaveTypeFormProps> = ({
  initialData,
  onSave,
  onBack,
  saving,
}) => {
  const $ui = useAppUiText();
  const [periodType, setPeriodType] = useState<"daily" | "hourly">(
    initialData?.period_type || "daily"
  );
  const [code, setCode] = useState(initialData?.code || "");
  const [name, setName] = useState(initialData?.name || "");
  const [color, setColor] = useState(initialData?.color || DEFAULT_LEAVE_COLOR);
  const [shortCode, setShortCode] = useState(initialData?.short_code || initialData?.code || "");
  const [rate, setRate] = useState<number>(initialData?.rate ?? 1.0);
  const [allowCompensatory, setAllowCompensatory] = useState<boolean>(
    initialData?.allow_compensatory ?? false
  );
  const [isUnpaid, setIsUnpaid] = useState<boolean>(initialData?.is_unpaid ?? false);
  const [eligibleFor, setEligibleFor] = useState<LeaveEligibility>(
    initialData?.eligible_for || "both"
  );
  const [excludedContractTypes, setExcludedContractTypes] = useState<string[]>(
    initialData?.excluded_contract_types || []
  );
  const [requestInAdvance, setRequestInAdvance] = useState<boolean>(
    initialData?.request_in_advance ?? false
  );
  const [requireAttachment, setRequireAttachment] = useState<boolean>(
    initialData?.require_attachment ?? false
  );
  const [policyConfig, setPolicyConfig] = useState<LeaveTypePolicyConfig>(() =>
    resolveLeaveTypePolicyConfig(initialData)
  );

  const updatePolicy = (patch: Partial<LeaveTypePolicyConfig>) => {
    setPolicyConfig((prev) => ({ ...prev, ...patch }));
  };

  const isAnnualType = code.trim().length > 0 && getLeaveTypeSlug({ code, name }) === "annual";
  const ruleValidation = useMemo(
    () =>
      validatePartialMonthRules(policyConfig.partial_month_rules, {
        requireCoverage: policyConfig.allow_prorate && policyConfig.partial_month_method === "earning_rules",
      }),
    [policyConfig.partial_month_rules, policyConfig.allow_prorate, policyConfig.partial_month_method]
  );
  const rulesInvalid = ruleValidation.errors.length > 0;

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    if (rulesInvalid) {
      document.getElementById("section-prorate")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    await onSave({
      id: initialData?.id,
      code,
      name,
      color,
      short_code: (shortCode || code).toUpperCase(),
      period_type: periodType,
      rate,
      allow_compensatory: allowCompensatory,
      is_unpaid: isUnpaid,
      eligible_for: eligibleFor,
      excluded_contract_types: excludedContractTypes,
      request_in_advance: requestInAdvance,
      require_attachment: requireAttachment,
      policy_config: policyConfig,
      is_active: initialData?.is_active ?? true,
    });
  };

  return (
    <LeaveFormShell
      formId={FORM_ID}
      title={initialData ? "Edit Leave Type" : "Create Leave Type"}
      onBack={onBack}
      onSubmit={handleSubmit}
      isSuperAdmin={false}
      pageClassName="leave-type-form-page"
      hideMobileDrawerTab
    >
      <div className="mx-auto w-full max-w-[1400px] pb-4">
        <div className="space-y-8 rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-border dark:bg-card sm:px-8 sm:py-8">
          <LeaveTypeInfoSection
            periodType={periodType}
            setPeriodType={setPeriodType}
            code={code}
            setCode={setCode}
            name={name}
            setName={setName}
            color={color}
            setColor={setColor}
            shortCode={shortCode}
            setShortCode={setShortCode}
            rate={rate}
            setRate={setRate}
            allowCompensatory={allowCompensatory}
            setAllowCompensatory={setAllowCompensatory}
            isUnpaid={isUnpaid}
            setIsUnpaid={setIsUnpaid}
          />

          <LeaveTypeConditionSection
            eligibleFor={eligibleFor}
            setEligibleFor={setEligibleFor}
          />

          <LeaveTypeContractRulesSection
            excludedContractTypes={excludedContractTypes}
            setExcludedContractTypes={setExcludedContractTypes}
            requestInAdvance={requestInAdvance}
            setRequestInAdvance={setRequestInAdvance}
            requireAttachment={requireAttachment}
            setRequireAttachment={setRequireAttachment}
            allowNegativeBalance={policyConfig.allow_negative_balance}
            setAllowNegativeBalance={(val) => updatePolicy({ allow_negative_balance: val })}
            balanceType={policyConfig.balance_type}
            setBalanceType={(val) => updatePolicy({ balance_type: val })}
          />

          <LeaveTypeProrateSection
            policyConfig={policyConfig}
            updatePolicy={updatePolicy}
            ruleValidation={ruleValidation}
          />

          {isAnnualType && (
            <>
              <LeaveTypeAccumulationSection policyConfig={policyConfig} updatePolicy={updatePolicy} />
              <LeaveTypeProbationSection policyConfig={policyConfig} updatePolicy={updatePolicy} />
            </>
          )}

          <LeaveTypeCarryOverSection policyConfig={policyConfig} updatePolicy={updatePolicy} />

          {isAnnualType && (
            <LeaveTypeProratePreview
              leaveTypeId={initialData?.id}
              code={code}
              name={name}
              policyConfig={policyConfig}
              rulesInvalid={rulesInvalid}
            />
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#2F80C8] px-4 text-xs font-medium text-white transition-colors hover:bg-[#266eb0] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <AppIcon className={saving ? "ri-loader-4-line animate-spin text-sm" : "ri-save-line text-sm"} />
              <span>{$ui(saving ? "Saving..." : "Save")}</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              disabled={saving}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-slate-200 px-4 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-slate-700 dark:text-slate-300"
            >
              <AppIcon className="ri-close-line text-sm" />
              <span>{$ui("Discard")}</span>
            </button>
          </div>
        </div>
      </div>
    </LeaveFormShell>
  );
};
