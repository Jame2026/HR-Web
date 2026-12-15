import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import {
  resolveLeaveTypePolicyConfig,
  type LeaveTypePolicyConfig,
  type LeaveTypeSetting,
} from "../../services/leaveSettingsService";
import { LeaveTypeInfoSection } from "./LeaveTypeInfoSection";
import { LeaveTypeContractRulesSection } from "./LeaveTypeContractRulesSection";
import { LeaveTypeProrateSection } from "./LeaveTypeProrateSection";
import { LeaveTypeCarryOverSection } from "./LeaveTypeCarryOverSection";
import { LeaveFormShell } from "../form/LeaveFormShell";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DEFAULT_LEAVE_COLOR } from "../../utils/leaveTypeStyle";

interface LeaveTypeFormProps {
  initialData?: LeaveTypeSetting | null;
  onSave: (data: Omit<LeaveTypeSetting, "id"> & { id?: string }) => Promise<boolean>;
  onBack: () => void;
  saving: boolean;
}

type NavSectionId = "section-general" | "section-prorate" | "section-carry-over";

const NAV_ITEMS: Array<{ id: NavSectionId; label: string }> = [
  { id: "section-general", label: "General" },
  { id: "section-prorate", label: "Pro-Rate" },
  { id: "section-carry-over", label: "Carry-Over" },
];

const FORM_ID = "leave-type-policy-form";

export const LeaveTypeForm: React.FC<LeaveTypeFormProps> = ({
  initialData,
  onSave,
  onBack,
  saving,
}) => {
  const $ui = useAppUiText();
  const [activeNav, setActiveNav] = useState<NavSectionId>("section-general");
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
  const [eligibleFor, setEligibleFor] = useState<"both" | "male" | "female">(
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

  const jumpToSection = (sectionId: NavSectionId) => {
    setActiveNav(sectionId);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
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
      pageClassName="create-leave-page"
      hideMobileDrawerTab
      headerRight={(
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onBack}
            disabled={saving}
            className="text-xs font-semibold"
          >
            {$ui("Cancel")}
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            disabled={saving}
            size="sm"
            className="gap-1.5 bg-[#1D64F2] text-xs font-semibold text-white hover:bg-[#1554D4]"
          >
            <AppIcon className={saving ? "ri-loader-4-line animate-spin size-3.5" : "ri-save-3-line size-3.5"} />
            <span>{$ui(saving ? "Saving..." : "Save Changes")}</span>
          </Button>
        </>
      )}
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-start">
        <nav
          aria-label={$ui("Leave Type Sections")}
          className="flex shrink-0 gap-1 overflow-x-auto pb-1 md:sticky md:top-2 md:w-44 md:flex-col md:pb-0"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpToSection(item.id)}
                className={`flex shrink-0 cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  active
                    ? "border-l-2 border-[#1D64F2] bg-blue-50/70 text-[#1D64F2] dark:bg-blue-950/30"
                    : "text-muted-foreground hover:bg-white hover:text-foreground dark:hover:bg-card"
                }`}
              >
                <span
                  className={`size-2 rounded-full ${
                    active ? "bg-[#1D64F2]" : "bg-slate-300 dark:bg-slate-600"
                  }`}
                />
                <span>{$ui(item.label)}</span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1 space-y-4">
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

          <LeaveTypeProrateSection policyConfig={policyConfig} updatePolicy={updatePolicy} />

          <LeaveTypeCarryOverSection policyConfig={policyConfig} updatePolicy={updatePolicy} />
        </div>
      </div>
    </LeaveFormShell>
  );
};
