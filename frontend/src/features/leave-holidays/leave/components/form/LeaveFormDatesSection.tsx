import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useMemo, useEffect } from "react";
import type { LeaveFormData, LeaveTypeBalanceStats, Employee } from "../../types";
import {
  type LeaveTypeSetting,
  getLeaveTypeSlug,
  getStoredLeaveTypes,
} from "../../services/leaveSettingsService";
import { getLeaveTypeDisplay } from "../../utils/leaveDisplayUtils";
import { LeaveFormTypeBalances } from "./LeaveFormTypeBalances";
import { LeaveLabourLawSelectors } from "./LeaveLabourLawSelectors";
import { LeaveDateRangeFields } from "./LeaveDateRangeFields";
import { LeaveDeductionPeriodSection } from "./LeaveDeductionPeriodSection";

interface LeaveFormDatesSectionProps {
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  requestedDays: number;
  annualPreview?: { error?: string; loading: boolean };
  showDeductionPeriod: boolean;
  setShowDeductionPeriod: React.Dispatch<React.SetStateAction<boolean>>;
  currentStats: LeaveTypeBalanceStats;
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
}

export function LeaveFormDatesSection({
  formData,
  setFormData,
  requestedDays,
  annualPreview,
  showDeductionPeriod,
  setShowDeductionPeriod,
  currentStats,
  remainingAfterLeave,
  isOverBalance,
  leaveTypes: propLeaveTypes,
  activeTypeCfg,
  selectedEmployee,
  handleSelectSpecialCategory,
  handleSelectMaternityCategory,
}: LeaveFormDatesSectionProps) {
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

  // If current leave_type is not allowed for this employee, fallback to annual leave
  useEffect(() => {
    if (activeLeaveTypes.length > 0) {
      const isValid = activeLeaveTypes.some(
        (t) => getLeaveTypeSlug(t) === formData.leave_type
      );
      if (!isValid) {
        setFormData((prev) => ({
          ...prev,
          leave_type: getLeaveTypeSlug(activeLeaveTypes[0]),
          category_law: "",
        }));
      }
    }
  }, [activeLeaveTypes, formData.leave_type, setFormData]);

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
    <div className="space-y-4 w-full my-4">
      {/* LEAVE TYPE INFO Blue Header */}
      <div>
        <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("LEAVE TYPE INFO")}</h3>
      </div>

      {/* Row 1: Leave Type */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-foreground shrink-0">{$ui("Leave Type")}<span className="text-rose-500">*</span>
        </label>

        <div className="w-full max-w-md relative">
          <select
            value={formData.leave_type}
            onChange={handleTypeChange}
            className="w-full py-1.5 px-3 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer appearance-none pr-8"
          >
            {activeLeaveTypes.map((type) => {
              const slug = getLeaveTypeSlug(type);
              const display = getLeaveTypeDisplay(slug);
              const label = type.name?.includes("(") ? type.name : display.fullName;
              return (
                <option key={type.id || type.code} value={slug}>
                  {$ui(label)}
                </option>
              );
            })}
          </select>
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
            <i className="ri-arrow-down-s-fill text-xs" />
          </div>
        </div>
      </div>

      {/* Leave Type Balance Stats (Displaying Total Entitlement, Used, Available) */}
      {formData.leave_type && (
        <div className="flex flex-col sm:flex-row items-start gap-1.5 sm:gap-6 my-1">
          <div className="hidden sm:block sm:w-36 md:w-44 shrink-0" />
          <div className="w-full max-w-2xl">
            <LeaveFormTypeBalances currentStats={currentStats} />
          </div>
        </div>
      )}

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
  );
}
