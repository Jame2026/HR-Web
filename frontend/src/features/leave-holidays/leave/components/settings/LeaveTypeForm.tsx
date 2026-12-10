import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveTypeInfoSection } from "./LeaveTypeInfoSection";
import { LeaveTypeConditionSection } from "./LeaveTypeConditionSection";
import { LeaveTypeContractRulesSection } from "./LeaveTypeContractRulesSection";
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
      is_active: initialData?.is_active ?? true,
    });
  };

  return (
    <LeaveFormShell
      title={initialData ? "Edit Leave Type" : "Create Leave Type"}
      onBack={onBack}
      onSubmit={handleSubmit}
      isSuperAdmin={false}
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

      <LeaveTypeContractRulesSection
        excludedContractTypes={excludedContractTypes}
        setExcludedContractTypes={setExcludedContractTypes}
        requestInAdvance={requestInAdvance}
        setRequestInAdvance={setRequestInAdvance}
        requireAttachment={requireAttachment}
        setRequireAttachment={setRequireAttachment}
      />

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
        <Button
          type="submit"
          disabled={saving}
          size="lg"
          className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"
        >
          {saving ? (
            <AppIcon className="ri-loader-4-line animate-spin size-4" />
          ) : (
            <AppIcon className="ri-save-3-line size-4" />
          )}
          <span>{$ui(saving ? "Saving..." : "Save")}</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onBack}
          disabled={saving}
          className="min-w-[12.5rem] bg-muted px-6 text-sm font-semibold shadow-sm hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
        >
          <AppIcon className="ri-close-line size-4" />
          <span>{$ui("Discard")}</span>
        </Button>
      </div>
    </LeaveFormShell>
  );
};
