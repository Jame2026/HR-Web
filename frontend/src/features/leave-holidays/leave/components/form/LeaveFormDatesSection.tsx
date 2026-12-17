import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useMemo, useEffect } from "react";
import type { LeaveFormData, Employee } from "../../types";
import {
  type LeaveTypeSetting,
  getLeaveTypeSlug,
  getStoredLeaveTypes,
  isContractTypeExcluded,
} from "../../services/leaveSettingsService";
import { getLeaveTypeDisplay, stripKhmerParenthetical } from "../../utils/leaveDisplayUtils";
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
  handleSelectSpecialCategory?: (catId: string) => void;
  handleSelectMaternityCategory?: (catId: string) => void;
  handleApply90DaysMaternity?: () => void;
  /** Probation/internship employees cannot request annual leave. */
  annualNotEligible?: boolean;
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
  handleSelectSpecialCategory,
  handleSelectMaternityCategory,
  annualNotEligible = false,
}: Readonly<LeaveFormDatesSectionProps>) {
  const $ui = useAppUiText();
  // Dynamic active leave types list from Settings filtered by Cambodia Labour Law & employee eligibility
  const activeLeaveTypes = useMemo(() => {
    const list = propLeaveTypes && propLeaveTypes.length > 0 ? propLeaveTypes : getStoredLeaveTypes();
    const active = list.filter((t) => t.is_active);
    const available = active.length > 0 ? active : list;

    if (!selectedEmployee) return available;
    const empGender = selectedEmployee.gender?.toLowerCase() || "";

    return available.filter((t) => {
      const slug = getLeaveTypeSlug(t);
      // Cambodia Labour Law Art. 182: Maternity leave strictly for female workers
      if (slug === "maternity" || t.eligible_for === "female") {
        if (empGender === "male") return false;
      }
      // Paternity leave strictly for male workers
      if (slug === "paternity" || t.eligible_for === "male") {
        if (empGender === "female") return false;
      }
      return true;
    });
  }, [propLeaveTypes, selectedEmployee]);

  // Clear a previously selected leave type if it is no longer allowed for this employee.
  // Never auto-select a type: the field stays on its placeholder until the user chooses one.
  useEffect(() => {
    if (!formData.leave_type || activeLeaveTypes.length === 0) return;
    const isValid = activeLeaveTypes.some((t) => {
      const slug = getLeaveTypeSlug(t);
      if (slug === formData.leave_type && slug === "annual" && annualNotEligible) return false;
      return (
        slug === formData.leave_type &&
        !isContractTypeExcluded(t.excluded_contract_types, selectedEmployee)
      );
    });
    if (!isValid) {
      setFormData((prev) => ({ ...prev, leave_type: "", category_law: "" }));
    }
  }, [activeLeaveTypes, annualNotEligible, formData.leave_type, selectedEmployee, setFormData]);

  const handleTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newType = e.target.value;
    setFormData((prev) => {
      let nextCat = "";
      let nextEnd = prev.end_date;
      if (newType === "maternity" && prev.start_date) {
        const d = new Date(prev.start_date);
        d.setDate(d.getDate() + 89);
        nextEnd = d.toISOString().split("T")[0];
        nextCat = "Standard Delivery (Labour Law Art. 182)";
      }
      return { ...prev, leave_type: newType, category_law: nextCat, end_date: nextEnd };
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
                const excluded =
                  isContractTypeExcluded(type.excluded_contract_types, selectedEmployee) ||
                  (slug === "annual" && annualNotEligible);
                return (
                  <option key={type.id || type.code} value={slug} disabled={excluded}>
                    {excluded ? `${$ui(label)} (${$ui("Not allowed")})` : $ui(label)}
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
          handleSelectSpecialCategory={handleSelectSpecialCategory}
          handleSelectMaternityCategory={handleSelectMaternityCategory}
        />

        {/* From Date, To Date, Reason, Remark */}
        <LeaveDateRangeFields
          formData={formData}
          setFormData={setFormData}
          requestedDays={requestedDays}
          typeCode={activeTypeCfg?.code}
        />
        {formData.leave_type === "annual" && annualPreview?.loading && <p className="text-xs text-muted-foreground">{$ui("Calculating scheduled leave…")}</p>}
        {formData.leave_type === "annual" && annualPreview?.error && <p className="text-xs text-rose-600">{annualPreview.error}</p>}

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
