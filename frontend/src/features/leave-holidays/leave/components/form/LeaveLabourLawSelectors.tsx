import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { useTranslation } from "react-i18next";
import type { LeaveFormData, Employee } from "../../types";
import { findLeaveOption, leaveOptionEndDate, leaveOptionName, type LeaveOption } from "../../utils/leaveOptions";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

const OPTION_FIELDS: Record<string, { label: string; placeholder: string }> = {
  special: { label: "Special Leave Type", placeholder: "Select special leave type..." },
  maternity: { label: "Maternity Leave Type", placeholder: "Select Delivery Option..." },
};

const selectClassName =
  "h-[36px] w-full cursor-pointer appearance-none rounded-[6px] border border-slate-200 bg-white pr-8 text-sm text-foreground focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7] dark:border-border dark:bg-background";

interface LeaveLabourLawSelectorsProps {
  formData: LeaveFormData;
  setFormData: React.Dispatch<React.SetStateAction<LeaveFormData>>;
  activeTypeCfg?: {
    eligibleFor?: string;
  };
  selectedEmployee?: Employee | null;
  leaveOptions: LeaveOption[];
}

export function LeaveLabourLawSelectors({
  formData,
  setFormData,
  activeTypeCfg,
  selectedEmployee,
  leaveOptions,
}: LeaveLabourLawSelectorsProps) {
  const $ui = useAppUiText();
  const { i18n } = useTranslation();
  const isGenderRestricted = React.useMemo(() => {
    if (!activeTypeCfg?.eligibleFor || activeTypeCfg.eligibleFor === "both") return false;
    if (!selectedEmployee?.gender) return false;
    const empGender = selectedEmployee.gender.toLowerCase();
    return (
      (activeTypeCfg.eligibleFor === "female" && empGender === "male") ||
      (activeTypeCfg.eligibleFor === "male" && empGender === "female")
    );
  }, [activeTypeCfg?.eligibleFor, selectedEmployee?.gender]);

  const optionField = leaveOptions.length > 0 ? OPTION_FIELDS[formData.leave_type] : undefined;

  const handleOptionChange = (id: string) => {
    const option = findLeaveOption(leaveOptions, id);
    setFormData((prev) => ({
      ...prev,
      category_law: option ? leaveOptionName(option, i18n.resolvedLanguage) : "",
      end_date: leaveOptionEndDate(prev.start_date, option) ?? prev.end_date,
    }));
  };

  return (
    <>
      {optionField && (
        <FieldRow label={$ui(optionField.label)} required>
          <div className="relative max-w-md">
            <select
              required
              aria-label={$ui(optionField.label)}
              value={findLeaveOption(leaveOptions, formData.category_law)?.id ?? ""}
              onChange={(e) => handleOptionChange(e.target.value)}
              className={selectClassName}
            >
              <option value="">{$ui(optionField.placeholder)}</option>
              {leaveOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {leaveOptionName(option, i18n.resolvedLanguage)}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              <i className="ri-arrow-down-s-fill text-xs" />
            </div>
          </div>
        </FieldRow>
      )}

      {isGenderRestricted && (
        <FieldRow label="">
          <div className="max-w-md">
            <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-800 dark:text-amber-300 text-[11px]">{$ui("Notice: Designated for")}{activeTypeCfg?.eligibleFor}{$ui("employees.")}</div>
          </div>
        </FieldRow>
      )}
    </>
  );
}
