import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { LeaveFormData, Employee } from "../../types";
import {
  SPECIAL_LEAVE_LABOUR_LAW_CATEGORIES,
  MATERNITY_LEAVE_LABOUR_LAW_CATEGORIES,
} from "../../constants";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

const selectClassName =
  "h-[36px] w-full cursor-pointer appearance-none rounded-[6px] border border-slate-200 bg-white pr-8 text-sm text-foreground focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";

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

  // The chosen event is stored as its display name (used in the reason text and the leave slip),
  // but the options are keyed by id, so match on either to keep the selection visible.
  const selectedSpecialId = SPECIAL_LEAVE_LABOUR_LAW_CATEGORIES
    .find((cat) => cat.id === formData.category_law || cat.name === formData.category_law)?.id ?? "";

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
        <FieldRow label={$ui("Event (Art. 171)")} required>
          <div className="relative max-w-md">
            <select
              value={selectedSpecialId}
              onChange={(e) => {
                if (handleSelectSpecialCategory) {
                  handleSelectSpecialCategory(e.target.value);
                } else {
                  setFormData((prev) => ({ ...prev, category_law: e.target.value }));
                }
              }}
              className={selectClassName}
            >
              <option value="">{$ui("Select Cambodia Labour Law Event...")}</option>
              {SPECIAL_LEAVE_LABOUR_LAW_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              <i className="ri-arrow-down-s-fill text-xs" />
            </div>
          </div>
        </FieldRow>
      )}

      {formData.leave_type === "maternity" && (
        <FieldRow label={$ui("Delivery (Art. 182)")} required>
          <div className="relative max-w-md">
            <select
              value={formData.category_law || ""}
              onChange={(e) => {
                if (handleSelectMaternityCategory) {
                  handleSelectMaternityCategory(e.target.value);
                } else {
                  setFormData((prev) => ({ ...prev, category_law: e.target.value }));
                }
              }}
              className={selectClassName}
            >
              <option value="">{$ui("Select Delivery Option...")}</option>
              {MATERNITY_LEAVE_LABOUR_LAW_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              <i className="ri-arrow-down-s-fill text-xs" />
            </div>
          </div>
        </FieldRow>
      )}

      {(isGenderRestricted || isContractExcluded) && (
        <FieldRow label="">
          <div className="max-w-md">
            {isGenderRestricted && (
              <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-800 dark:text-amber-300 text-[11px]">{$ui("Notice: Designated for")}{activeTypeCfg?.eligibleFor}{$ui("employees.")}</div>
            )}
            {isContractExcluded && (
              <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-800 dark:text-amber-300 text-[11px]">{$ui("Notice: Not entitled under \"")}{selectedEmployee?.contract_type}&quot;.
              </div>
            )}
          </div>
        </FieldRow>
      )}
    </>
  );
}
