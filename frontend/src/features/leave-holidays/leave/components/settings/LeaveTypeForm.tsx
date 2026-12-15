import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import {
  resolveLeaveTypePolicyConfig,
  type LeaveTypePolicyConfig,
  type LeaveTypeSetting,
} from "../../services/leaveSettingsService";
import { LeaveTypeInfoSection } from "./LeaveTypeInfoSection";
import { LeaveTypeConditionSection } from "./LeaveTypeConditionSection";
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

type LeaveTypeFormSectionTab = "all" | "info" | "request" | "prorate" | "carry_over";

const FORM_TABS: Array<{ id: LeaveTypeFormSectionTab; label: string }> = [
  { id: "all", label: "All Sections" },
  { id: "info", label: "Leave Type Info" },
  { id: "request", label: "Leave Request Info" },
  { id: "prorate", label: "Leave Pro-Rate Info" },
  { id: "carry_over", label: "Leave Carry-Over Info" },
];

export const LeaveTypeForm: React.FC<LeaveTypeFormProps> = ({
  initialData,
  onSave,
  onBack,
  saving,
}) => {
  const $ui = useAppUiText();
  const [activeTab, setActiveTab] = useState<LeaveTypeFormSectionTab>("all");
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

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    await onSave({
      id: initialData?.id,
      code,
      name,
      // `short_code` falls back to the code so a badge always has a label.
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
      title={initialData ? "Edit Leave Type" : "Create Leave Type"}
      onBack={onBack}
      onSubmit={handleSubmit}
      isSuperAdmin={false}
      pageClassName="create-leave-page"
      hideMobileDrawerTab
    >
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-white p-2 shadow-xs dark:bg-card">
        {FORM_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? "bg-[#0284c7] text-white shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {$ui(tab.label)}
          </button>
        ))}
      </div>

      {(activeTab === "all" || activeTab === "info") && (
        <>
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
        </>
      )}

      {(activeTab === "all" || activeTab === "request") && (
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
      )}

      {(activeTab === "all" || activeTab === "prorate") && (
        <LeaveTypeProrateSection policyConfig={policyConfig} updatePolicy={updatePolicy} />
      )}

      {(activeTab === "all" || activeTab === "carry_over") && (
        <LeaveTypeCarryOverSection policyConfig={policyConfig} updatePolicy={updatePolicy} />
      )}

      <div className="sticky bottom-0 z-20 mt-4 flex flex-col gap-2 border-t border-border bg-white/95 px-6 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-end sm:bg-transparent sm:backdrop-blur-none md:static">
        <Button
          type="submit"
          disabled={saving}
          size="lg"
          className="w-full text-sm font-semibold shadow-sm sm:w-auto sm:min-w-[12.5rem]"
        >
          {saving ? (
            <AppIcon className="ri-loader-4-line animate-spin size-4" />
          ) : (
            <AppIcon className="ri-save-3-line size-4" />
          )}
          <span>{$ui(saving ? "Saving..." : "Save Leave Type")}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onBack}
          disabled={saving}
          className="w-full bg-muted text-sm font-semibold shadow-sm hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 sm:w-auto sm:min-w-[12.5rem]"
        >
          <AppIcon className="ri-close-line size-4" />
          <span>{$ui("Discard")}</span>
        </Button>
      </div>
    </LeaveFormShell>
  );
};
