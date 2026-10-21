import React, { useMemo } from "react";
import type { LeaveFormData, LeaveTypeBalanceStats, Employee } from "../../types";
import {
  type LeaveTypeSetting,
  getLeaveTypeSlug,
  getStoredLeaveTypes,
} from "../../services/leaveSettingsService";
import { getLeaveTypeDisplay } from "../../utils/leaveDisplayUtils";
import { LeaveFormTypeBalances } from "./LeaveFormTypeBalances";
import {
  SPECIAL_LEAVE_LABOUR_LAW_CATEGORIES,
  MATERNITY_LEAVE_LABOUR_LAW_CATEGORIES,
} from "../../constants";

interface LeaveFormDatesSectionProps {
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  requestedDays: number;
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
  handleApply90DaysMaternity,
}: LeaveFormDatesSectionProps) {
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
  React.useEffect(() => {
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

  const handleStartDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newStart = e.target.value;
    setFormData((prev) => {
      let nextEnd = prev.end_date;
      if (prev.leave_type === "maternity" && newStart) {
        const d = new Date(newStart);
        d.setDate(d.getDate() + 89);
        nextEnd = d.toISOString().split("T")[0];
      }
      return { ...prev, start_date: newStart, end_date: nextEnd || newStart };
    });
  };

  // Eligibility and exclusion checks
  const isGenderRestricted = useMemo(() => {
    if (!activeTypeCfg?.eligibleFor || activeTypeCfg.eligibleFor === "both") return false;
    if (!selectedEmployee?.gender) return false;
    const empGender = selectedEmployee.gender.toLowerCase();
    return (
      (activeTypeCfg.eligibleFor === "female" && empGender === "male") ||
      (activeTypeCfg.eligibleFor === "male" && empGender === "female")
    );
  }, [activeTypeCfg?.eligibleFor, selectedEmployee?.gender]);

  const isContractExcluded = useMemo(() => {
    if (!activeTypeCfg?.excludedContractTypes || activeTypeCfg.excludedContractTypes.length === 0) return false;
    if (!selectedEmployee?.contract_type) return false;
    return activeTypeCfg.excludedContractTypes.some(
      (ct) => ct.toLowerCase() === selectedEmployee.contract_type?.toLowerCase()
    );
  }, [activeTypeCfg?.excludedContractTypes, selectedEmployee?.contract_type]);

  return (
    <div className="space-y-4 w-full my-4">
      {/* LEAVE TYPE INFO Blue Header */}
      <div>
        <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">
          LEAVE TYPE INFO
        </h3>
      </div>

      {/* Row 1: Leave Type */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
          Leave Type <span className="text-rose-500">*</span>
        </label>

        <div className="w-full max-w-md relative">
          <select
            value={formData.leave_type}
            onChange={handleTypeChange}
            className="w-full py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer appearance-none pr-8"
          >
            {activeLeaveTypes.map((type) => {
              const slug = getLeaveTypeSlug(type);
              const display = getLeaveTypeDisplay(slug);
              const label = type.name?.includes("(") ? type.name : display.fullName;
              return (
                <option key={type.id || type.code} value={slug}>
                  {label}
                </option>
              );
            })}
          </select>
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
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

      {/* Special Leave Labour Law (Art. 171) Category Selector */}
      {formData.leave_type === "special" && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
          <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
            Event (Art. 171) <span className="text-rose-500">*</span>
          </label>
          <div className="w-full max-w-md relative">
            <select
              value={formData.category_law || ""}
              onChange={(e) => {
                if (handleSelectSpecialCategory) {
                  handleSelectSpecialCategory(e.target.value);
                } else {
                  setFormData((prev) => ({ ...prev, category_law: e.target.value }));
                }
              }}
              className="w-full py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer appearance-none pr-8"
            >
              <option value="">Select Cambodia Labour Law Event...</option>
              {SPECIAL_LEAVE_LABOUR_LAW_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} — {cat.lawRef}
                </option>
              ))}
            </select>
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
              <i className="ri-arrow-down-s-fill text-xs" />
            </div>
          </div>
        </div>
      )}

      {/* Maternity Leave Labour Law (Art. 182) Category Selector */}
      {formData.leave_type === "maternity" && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
          <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
            Delivery (Art. 182) <span className="text-rose-500">*</span>
          </label>
          <div className="w-full max-w-md relative">
            <select
              value={formData.category_law || ""}
              onChange={(e) => {
                if (handleSelectMaternityCategory) {
                  handleSelectMaternityCategory(e.target.value);
                } else {
                  setFormData((prev) => ({ ...prev, category_law: e.target.value }));
                }
              }}
              className="w-full py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer appearance-none pr-8"
            >
              <option value="">Select Delivery Option...</option>
              {MATERNITY_LEAVE_LABOUR_LAW_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
              <i className="ri-arrow-down-s-fill text-xs" />
            </div>
          </div>
        </div>
      )}

      {/* Policy notices if any */}
      {(isGenderRestricted || isContractExcluded) && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
          <div className="hidden sm:block sm:w-36 md:w-44 shrink-0" />
          <div className="w-full max-w-md">
            {isGenderRestricted && (
              <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-800 dark:text-amber-300 text-[11px]">
                Notice: Designated for {activeTypeCfg?.eligibleFor} employees.
              </div>
            )}
            {isContractExcluded && (
              <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-800 dark:text-amber-300 text-[11px]">
                Notice: Not entitled under &quot;{selectedEmployee?.contract_type}&quot;.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Row 2: From Date */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
          From Date <span className="text-rose-500">*</span>
        </label>

        <div className="w-full max-w-md relative">
          <input
            type="date"
            required
            value={formData.start_date}
            onChange={handleStartDateChange}
            className="w-full py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer"
          />
        </div>
      </div>

      {/* Row 3: To Date */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0">
          To Date <span className="text-rose-500">*</span>
        </label>

        <div className="w-full max-w-md relative">
          <input
            type="date"
            required
            value={formData.end_date}
            onChange={(e) => setFormData((prev) => ({ ...prev, end_date: e.target.value }))}
            className="w-full py-1.5 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-white focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer"
          />
        </div>
      </div>

      {/* Row 4: Reason */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0 sm:pt-2">
          Reason <span className="text-rose-500">*</span>
        </label>

        <div className="w-full max-w-md">
          <textarea
            rows={3}
            required
            value={formData.reason}
            onChange={(e) => setFormData((prev) => ({ ...prev, reason: e.target.value }))}
            placeholder="Reason"
            className="w-full py-2 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] resize-y"
          />
        </div>
      </div>

      {/* Row 5: Remark */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-6">
        <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0 sm:pt-2">
          Remark
        </label>

        <div className="w-full max-w-md">
          <textarea
            rows={3}
            maxLength={500}
            value={formData.remark || ""}
            onChange={(e) => setFormData((prev) => ({ ...prev, remark: e.target.value }))}
            placeholder="Remark"
            className="w-full py-2 px-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] resize-y"
          />
        </div>
      </div>

      {/* Row 6: Show deduction period Button */}
      <div className="flex flex-col sm:flex-row items-start gap-1.5 sm:gap-6 pt-1">
        <div className="hidden sm:block sm:w-36 md:w-44 shrink-0" />

        <div className="w-full max-w-md space-y-2">
          <button
            type="button"
            onClick={() => setShowDeductionPeriod((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] active:scale-[0.99] text-white text-xs font-semibold rounded shadow-2xs transition-colors cursor-pointer"
          >
            <i className="ri-information-line text-sm" />
            <span>{showDeductionPeriod ? "Hide deduction period" : "Show deduction period"}</span>
          </button>

          {/* Deduction Breakdown Details */}
          {showDeductionPeriod && (
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded text-xs space-y-1.5 animate-in fade-in-50 duration-100 shadow-2xs">
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                <span className="font-medium">Requested Period:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {requestedDays} {requestedDays === 1 ? "day" : "days"}
                </span>
              </div>
              <div className="flex justify-between items-center font-bold border-t border-slate-200 dark:border-slate-700 pt-1.5">
                <span className="text-slate-700 dark:text-slate-200">Balance After Leave:</span>
                <span className={isOverBalance ? "text-rose-600 font-extrabold" : "text-emerald-600 font-extrabold"}>
                  {typeof remainingAfterLeave === "number" ? `${remainingAfterLeave} days` : remainingAfterLeave}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
