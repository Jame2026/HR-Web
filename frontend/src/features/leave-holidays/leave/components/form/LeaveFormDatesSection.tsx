import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useMemo, useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { LeaveFormData, Employee } from "../../types";
import {
  type LeaveTypeSetting,
  getLeaveTypeSlug,
  getStoredLeaveTypes,
  isLeaveTypeOpenToGender,
  resolveLeaveTypePolicyConfig,
} from "../../services/leaveSettingsService";
import { getLeaveTypeDisplay, stripKhmerParenthetical } from "../../utils/leaveDisplayUtils";
import { leaveOptionEndDate, leaveOptionName } from "../../utils/leaveOptions";
import { LeaveLabourLawSelectors } from "./LeaveLabourLawSelectors";
import { LeaveDateRangeFields } from "./LeaveDateRangeFields";
import { LeaveDeductionPeriodSection } from "./LeaveDeductionPeriodSection";
import { LeaveFormSection } from "./LeaveFormSection";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

interface LeaveFormDatesSectionProps {
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  requestedDays: number;
  annualPreview?: { error?: string; loading: boolean };
  showDeductionPeriod: boolean;
  setShowDeductionPeriod: React.Dispatch<React.SetStateAction<boolean>>;
  remainingAfterLeave: number | string;
  isOverBalance: boolean;
  leaveTypes?: LeaveTypeSetting[];
  activeTypeCfg?: {
    code?: string;
    label?: string;
    requiresUpload?: boolean;
    periodType?: string;
    isUnpaid?: boolean;
    eligibleFor?: string;
    excludedContractTypes?: string[];
  };
  selectedEmployee?: Employee | null;
}

export function LeaveFormDatesSection({
  formData,
  setFormData,
  requestedDays,
  annualPreview,
  showDeductionPeriod,
  setShowDeductionPeriod,
  remainingAfterLeave,
  isOverBalance,
  leaveTypes: propLeaveTypes,
  activeTypeCfg,
  selectedEmployee,
}: Readonly<LeaveFormDatesSectionProps>) {
  const $ui = useAppUiText();
  const { i18n } = useTranslation();
  const activeLeaveTypes = useMemo(() => {
    const list = propLeaveTypes && propLeaveTypes.length > 0 ? propLeaveTypes : getStoredLeaveTypes();
    const active = list.filter((t) => t.is_active);
    const available = active.length > 0 ? active : list;

    if (!selectedEmployee) return available;
    return available.filter((t) => isLeaveTypeOpenToGender(getLeaveTypeSlug(t), selectedEmployee.gender, available));
  }, [propLeaveTypes, selectedEmployee]);

  // Clear a previously selected leave type if it is no longer allowed for this employee.
  // Never auto-select a type: the field stays on its placeholder until the user chooses one.
  useEffect(() => {
    if (!formData.leave_type || activeLeaveTypes.length === 0) return;
    const isValid = activeLeaveTypes.some((t) => getLeaveTypeSlug(t) === formData.leave_type);
    if (!isValid) {
      setFormData((prev) => ({ ...prev, leave_type: "", category_law: "" }));
    }
  }, [activeLeaveTypes, formData.leave_type, setFormData]);

  const optionsForType = (slug: string) =>
    resolveLeaveTypePolicyConfig(activeLeaveTypes.find((type) => getLeaveTypeSlug(type) === slug)).leave_options;
  const leaveOptions = optionsForType(formData.leave_type);

  const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newType = e.target.value;
    setFormData((prev) => {
      const firstOption = newType === "maternity" && prev.start_date ? optionsForType(newType)[0] : undefined;
      return {
        ...prev,
        leave_type: newType,
        category_law: firstOption ? leaveOptionName(firstOption, i18n.resolvedLanguage) : "",
        end_date: leaveOptionEndDate(prev.start_date, firstOption) ?? prev.end_date,
      };
    });
  };

  return (
    <LeaveFormSection title="LEAVE TYPE INFO">
      <div className="space-y-[14px]">
        {/* Row 1: Leave Type */}
        <FieldRow label={$ui("Leave Type")} required>
          <div className="relative max-w-md">
            <select
              required
              value={formData.leave_type}
              onChange={handleTypeChange}
              className={`h-[36px] w-full cursor-pointer appearance-none rounded-[6px] border border-slate-200 bg-white pr-8 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background ${
                formData.leave_type ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              <option value="" disabled>{$ui("Select Leave Type")}</option>
              {activeLeaveTypes.map((type) => {
                const slug = getLeaveTypeSlug(type);
                const display = getLeaveTypeDisplay(slug);
                const label = stripKhmerParenthetical(type.name || "") || display.fullName;
                return (
                  <option key={type.id || type.code} value={slug}>
                    {$ui(label)}
                  </option>
                );
              })}
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              <i className="ri-arrow-down-s-fill text-xs" />
            </div>
          </div>
        </FieldRow>

        {/* Leave balances are shown under the selected employee in the EMPLOYEE INFO section. */}

        {/* Special & Maternity Labour Law Selectors & Policy Restrictions */}
        <LeaveLabourLawSelectors
          formData={formData}
          setFormData={setFormData}
          activeTypeCfg={activeTypeCfg}
          selectedEmployee={selectedEmployee}
          leaveOptions={leaveOptions}
        />

        {/* From Date, To Date, Reason, Remark */}
        <LeaveDateRangeFields
          leaveOptions={leaveOptions}
          formData={formData}
          setFormData={setFormData}
          requestedDays={requestedDays}
          typeCode={activeTypeCfg?.code}
        />
        {annualPreview?.loading && <p className="text-xs text-muted-foreground">{$ui("Calculating scheduled leave…")}</p>}
        {annualPreview?.error && <p className="text-xs text-rose-600">{annualPreview.error}</p>}

        {/* Show deduction period Button & Breakdown */}
        <LeaveDeductionPeriodSection
          showDeductionPeriod={showDeductionPeriod}
          setShowDeductionPeriod={setShowDeductionPeriod}
          requestedDays={requestedDays}
          remainingAfterLeave={remainingAfterLeave}
          isOverBalance={isOverBalance}
        />
      </div>
    </LeaveFormSection>
  );
}
