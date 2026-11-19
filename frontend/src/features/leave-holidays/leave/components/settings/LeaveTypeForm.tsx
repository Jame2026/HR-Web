import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState } from "react";
import type { LeaveTypeSetting } from "../../services/leaveSettingsService";
import { LeaveTypeInfoSection } from "./LeaveTypeInfoSection";
import { LeaveTypeConditionSection } from "./LeaveTypeConditionSection";
import { LeaveTypeContractRulesSection } from "./LeaveTypeContractRulesSection";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    await onSave({
      id: initialData?.id,
      code,
      name,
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
    <div className="w-full space-y-6 font-sans">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-normal text-foreground tracking-tight">
            {initialData ? $ui("Edit Leave Type") : $ui("Create Leave Type")}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Configure rules, eligible contracts, and entitlement balance policies.")}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
        >
          <AppIcon className="ri-arrow-left-line size-4" />
          <span>{$ui("Back")}</span>
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <LeaveTypeInfoSection
          periodType={periodType}
          setPeriodType={setPeriodType}
          code={code}
          setCode={setCode}
          name={name}
          setName={setName}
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

        <div className="pt-4 border-t border-border flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            disabled={saving}
            size="lg"
            className="min-w-[10rem] px-6 text-xs font-semibold shadow-sm"
          >
            {saving ? (
              <AppIcon className="ri-loader-4-line animate-spin size-4" />
            ) : (
              <AppIcon className="ri-save-3-line size-4" />
            )}
            <span>{$ui("Save")}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onBack}
            disabled={saving}
            className="min-w-[10rem] px-6 text-xs font-semibold shadow-sm"
          >
            <AppIcon className="ri-close-line size-4" />
            <span>{$ui("Discard")}</span>
          </Button>
        </div>
      </form>
    </div>
  );
};
