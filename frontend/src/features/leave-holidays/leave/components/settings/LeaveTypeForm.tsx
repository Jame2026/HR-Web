import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useMemo, useState } from "react";
import {
  getLeaveTypeSlug,
  resolveLeaveTypePolicyConfig,
  type LeaveEligibility,
  type LeaveTypePolicyConfig,
  type LeaveTypeSetting,
} from "../../services/leaveSettingsService";
import { findInvalidLeaveOption, supportsLeaveOptions } from "../../utils/leaveOptions";
import { validatePartialMonthRules } from "../../utils/leavePartialMonthRules";
import { LeaveTypeInfoSection } from "./LeaveTypeInfoSection";
import { LeaveTypeConditionSection } from "./LeaveTypeConditionSection";
import { LeaveTypeOptionsSection } from "./LeaveTypeOptionsSection";
import { LeaveTypeContractRulesSection } from "./LeaveTypeContractRulesSection";
import { LeaveTypeProrateSection } from "./LeaveTypeProrateSection";
import { LeaveTypeAccumulationSection } from "./LeaveTypeAccumulationSection";
import { LeaveTypeProbationSection } from "./LeaveTypeProbationSection";
import { LeaveTypeProratePreview } from "./LeaveTypeProratePreview";
import { LeaveTypeCarryOverSection } from "./LeaveTypeCarryOverSection";
import { LeaveFormShell } from "../form/LeaveFormShell";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DEFAULT_LEAVE_COLOR } from "../../utils/leaveTypeStyle";
import { cn } from "@/lib/utils";

type LeaveTypeFormTab = "general" | "entitlement";

const TABS: ReadonlyArray<{ id: LeaveTypeFormTab; label: string }> = [
  { id: "general", label: "General" },
  { id: "entitlement", label: "Entitlement & Accrual" },
];

interface LeaveTypeFormProps {
  initialData?: LeaveTypeSetting | null;
  onSave: (
    data: Omit<LeaveTypeSetting, "id"> & { id?: string },
  ) => Promise<boolean>;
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
  const [tab, setTab] = useState<LeaveTypeFormTab>("general");
  const [periodType, setPeriodType] = useState<"daily" | "hourly">(
    initialData?.period_type || "daily",
  );
  const [code, setCode] = useState(initialData?.code || "");
  const [name, setName] = useState(initialData?.name || "");
  const [color, setColor] = useState(initialData?.color || DEFAULT_LEAVE_COLOR);
  const [shortCode, setShortCode] = useState(
    initialData?.short_code || initialData?.code || "",
  );
  const [rate, setRate] = useState<number>(initialData?.rate ?? 1.0);
  const [allowCompensatory, setAllowCompensatory] = useState<boolean>(
    initialData?.allow_compensatory ?? false,
  );
  const [isUnpaid, setIsUnpaid] = useState<boolean>(
    initialData?.is_unpaid ?? false,
  );
  const [eligibleFor, setEligibleFor] = useState<LeaveEligibility>(
    initialData?.eligible_for || "both",
  );
  const [excludedContractTypes, setExcludedContractTypes] = useState<string[]>(
    initialData?.excluded_contract_types || [],
  );
  const [requestInAdvance, setRequestInAdvance] = useState<boolean>(
    initialData?.request_in_advance ?? false,
  );
  const [requireAttachment, setRequireAttachment] = useState<boolean>(
    initialData?.require_attachment ?? false,
  );
  const [policyConfig, setPolicyConfig] = useState<LeaveTypePolicyConfig>(() =>
    resolveLeaveTypePolicyConfig(initialData),
  );

  const updatePolicy = (patch: Partial<LeaveTypePolicyConfig>) => {
    setPolicyConfig((prev) => ({ ...prev, ...patch }));
  };

  const typeSlug = code.trim() ? getLeaveTypeSlug({ code, name }) : "";
  const isAnnualType = typeSlug === "annual";
  const hasLeaveOptions = supportsLeaveOptions(typeSlug);
  const [showOptionErrors, setShowOptionErrors] = useState(false);
  const invalidOption = hasLeaveOptions ? findInvalidLeaveOption(policyConfig.leave_options) : null;
  const ruleValidation = useMemo(
    () =>
      validatePartialMonthRules(policyConfig.partial_month_rules, {
        requireCoverage:
          policyConfig.allow_prorate &&
          policyConfig.partial_month_method === "earning_rules",
      }),
    [
      policyConfig.partial_month_rules,
      policyConfig.allow_prorate,
      policyConfig.partial_month_method,
    ],
  );
  const rulesInvalid = !isAnnualType && ruleValidation.errors.length > 0;

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setTab("general");
      window.setTimeout(
        () =>
          document
            .getElementById(code.trim() ? "leave-type-name" : "leave-type-code")
            ?.focus(),
        0,
      );
      return;
    }
    if (invalidOption) {
      setTab("general");
      setShowOptionErrors(true);
      window.setTimeout(() => document.getElementById(`leave-option-${invalidOption.field}-${invalidOption.index}`)?.focus(), 0);
      return;
    }
    if (rulesInvalid) {
      setTab("entitlement");
      window.setTimeout(
        () =>
          document
            .getElementById("section-prorate")
            ?.scrollIntoView({ behavior: "smooth", block: "start" }),
        0,
      );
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
      <div className="w-full pb-4">
        <div className="space-y-8 rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-border dark:bg-card sm:px-8 sm:py-8">
          <div
            role="tablist"
            aria-label={$ui("Leave type settings")}
            className="flex gap-6 border-b border-slate-200 dark:border-border"
          >
            {TABS.map((item) => {
              const active = tab === item.id;
              const hasError = item.id === "entitlement" && rulesInvalid;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`leave-type-tab-${item.id}`}
                  aria-selected={active}
                  aria-controls={`leave-type-panel-${item.id}`}
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "-mb-px inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-2.5 text-[13px] font-medium transition-colors",
                    active
                      ? "border-[#2F80C8] text-[#2F80C8]"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200",
                  )}
                >
                  {$ui(item.label)}
                  {hasError && (
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-rose-500"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {tab === "general" ? (
            <div
              role="tabpanel"
              id="leave-type-panel-general"
              aria-labelledby="leave-type-tab-general"
              className="space-y-8"
            >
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

              {hasLeaveOptions && (
                <LeaveTypeOptionsSection
                  options={policyConfig.leave_options}
                  invalid={showOptionErrors ? invalidOption : null}
                  onChange={(options) => updatePolicy({ leave_options: options })}
                />
              )}

              <LeaveTypeContractRulesSection
                excludedContractTypes={excludedContractTypes}
                setExcludedContractTypes={setExcludedContractTypes}
                requestInAdvance={requestInAdvance}
                setRequestInAdvance={setRequestInAdvance}
                requireAttachment={requireAttachment}
                setRequireAttachment={setRequireAttachment}
                allowNegativeBalance={policyConfig.allow_negative_balance}
                setAllowNegativeBalance={(val) =>
                  updatePolicy({ allow_negative_balance: val })
                }
                balanceType={policyConfig.balance_type}
                setBalanceType={(val) => updatePolicy({ balance_type: val })}
                advanceNoticeRules={policyConfig.advance_notice_rules}
                setAdvanceNoticeRules={(rules) =>
                  updatePolicy({ advance_notice_rules: rules })
                }
                attachmentRules={policyConfig.attachment_rules}
                setAttachmentRules={(rules) =>
                  updatePolicy({ attachment_rules: rules })
                }
              />
            </div>
          ) : (
            <div
              role="tabpanel"
              id="leave-type-panel-entitlement"
              aria-labelledby="leave-type-tab-entitlement"
              className="space-y-8"
            >
              <LeaveTypeProrateSection
                policyConfig={policyConfig}
                updatePolicy={updatePolicy}
                ruleValidation={ruleValidation}
                isAnnual={isAnnualType}
              />

              {isAnnualType && (
                <>
                  <LeaveTypeAccumulationSection
                    policyConfig={policyConfig}
                    updatePolicy={updatePolicy}
                  />
                  <LeaveTypeProbationSection
                    policyConfig={policyConfig}
                    updatePolicy={updatePolicy}
                  />
                </>
              )}

              <LeaveTypeCarryOverSection
                policyConfig={policyConfig}
                updatePolicy={updatePolicy}
              />

              {isAnnualType && (
                <LeaveTypeProratePreview
                  leaveTypeId={initialData?.id}
                  code={code}
                  name={name}
                  policyConfig={policyConfig}
                  rulesInvalid={rulesInvalid}
                />
              )}
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[#2F80C8] px-4 text-xs font-medium text-white transition-colors hover:bg-[#266eb0] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <AppIcon
                className={
                  saving
                    ? "ri-loader-4-line animate-spin text-sm"
                    : "ri-save-line text-sm"
                }
              />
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
