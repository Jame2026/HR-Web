import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveFormData, Employee } from "../../types";
import {
  SPECIAL_LEAVE_LABOUR_LAW_CATEGORIES,
  MATERNITY_LEAVE_LABOUR_LAW_CATEGORIES,
} from "../../constants";

interface LeaveLabourLawSelectorsProps {
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  activeTypeCfg?: {
    eligibleFor?: string;
    excludedContractTypes?: string[];
  };
  selectedEmployee?: Employee | null;
  handleSelectSpecialCategory?: (catId: string) => void;
  handleSelectMaternityCategory?: (catId: string) => void;
}

export function LeaveLabourLawSelectors({
  formData,
  setFormData,
  activeTypeCfg,
  selectedEmployee,
  handleSelectSpecialCategory,
  handleSelectMaternityCategory,
}: LeaveLabourLawSelectorsProps) {
  const $ui = useAppUiText();
  const isGenderRestricted = React.useMemo(() => {
    if (!activeTypeCfg?.eligibleFor || activeTypeCfg.eligibleFor === "both") return false;
    if (!selectedEmployee?.gender) return false;
    const empGender = selectedEmployee.gender.toLowerCase();
    return (
      (activeTypeCfg.eligibleFor === "female" && empGender === "male") ||
      (activeTypeCfg.eligibleFor === "male" && empGender === "female")
    );
  }, [activeTypeCfg?.eligibleFor, selectedEmployee?.gender]);

  const isContractExcluded = React.useMemo(() => {
    if (!activeTypeCfg?.excludedContractTypes || activeTypeCfg.excludedContractTypes.length === 0) return false;
    if (!selectedEmployee?.contract_type) return false;
    return activeTypeCfg.excludedContractTypes.some(
      (ct) => ct.toLowerCase() === selectedEmployee.contract_type?.toLowerCase()
    );
  }, [activeTypeCfg?.excludedContractTypes, selectedEmployee?.contract_type]);

  return (
    <>
      {formData.leave_type === "special" && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
          <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-foreground shrink-0">{$ui("Event (Art. 171)")}<span className="text-rose-500">*</span>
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
              className="w-full py-1.5 px-3 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer appearance-none pr-8"
            >
              <option value="">{$ui("Select Cambodia Labour Law Event...")}</option>
              {SPECIAL_LEAVE_LABOUR_LAW_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} — {cat.lawRef}
                </option>
              ))}
            </select>
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
              <i className="ri-arrow-down-s-fill text-xs" />
            </div>
          </div>
        </div>
      )}

      {formData.leave_type === "maternity" && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
          <label className="sm:w-36 md:w-44 text-left sm:text-right text-xs font-medium text-foreground shrink-0">{$ui("Delivery (Art. 182)")}<span className="text-rose-500">*</span>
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
              className="w-full py-1.5 px-3 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] cursor-pointer appearance-none pr-8"
            >
              <option value="">{$ui("Select Delivery Option...")}</option>
              {MATERNITY_LEAVE_LABOUR_LAW_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground">
              <i className="ri-arrow-down-s-fill text-xs" />
            </div>
          </div>
        </div>
      )}

      {(isGenderRestricted || isContractExcluded) && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-6">
          <div className="hidden sm:block sm:w-36 md:w-44 shrink-0" />
          <div className="w-full max-w-md">
            {isGenderRestricted && (
              <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-800 dark:text-amber-300 text-[11px]">{$ui("Notice: Designated for")}{activeTypeCfg?.eligibleFor}{$ui("employees.")}</div>
            )}
            {isContractExcluded && (
              <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-800 dark:text-amber-300 text-[11px]">{$ui("Notice: Not entitled under \"")}{selectedEmployee?.contract_type}&quot;.
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
