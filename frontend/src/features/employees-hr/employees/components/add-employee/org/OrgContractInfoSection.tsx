import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useMemo, useCallback } from "react";
import type { EmployeeFormState } from "../../../types";
import { SearchableSelect } from "@/components/SearchableSelect";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { getCurrentDmyDatePlaceholder } from "@/components/common/datePlaceholders";
import {
  getContractPeriodMonths,
  calculateContractEndDate,
  formatIsoToDmy,
  type ContractTypeRef,
} from "../../../utils/contractDateUtils";

interface OrgContractInfoSectionProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
  contractTypes?: string[];
  rawContractTypes?: ContractTypeRef[];
}

export const OrgContractInfoSection = memo(function OrgContractInfoSection({
  form,
  onChange,
  contractTypes = [
    "1-YEAR FDC",
    "2-YEAR FDC",
    "3-YEAR FDC",
    "PERMANENT (UDC)",
    "PROBATION",
    "Internship",
  ],
  rawContractTypes = [],
}: OrgContractInfoSectionProps) {
  const $ui = useAppUiText();
  const effectiveStartDate =
    form.contract_effective_date || form.start_date || form.join_date || "";

  // UDC/permanent/unfixed contracts have no end date — they run indefinitely ("Never").
  const isOpenEndedContract = useMemo(() => {
    const lower = (form.contract_type || "").toLowerCase().trim();
    return lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed");
  }, [form.contract_type]);

  const periodMonths = useMemo(
    () => getContractPeriodMonths(form.contract_type, rawContractTypes),
    [form.contract_type, rawContractTypes]
  );

  const predictedEndIso = useMemo(() => {
    if (!effectiveStartDate || !periodMonths || periodMonths <= 0) return "";
    return calculateContractEndDate(effectiveStartDate, periodMonths);
  }, [effectiveStartDate, periodMonths]);

  const predictedEndDmy = useMemo(() => {
    if (!predictedEndIso) return "";
    return formatIsoToDmy(predictedEndIso);
  }, [predictedEndIso]);

  // Determine placeholder: show predicted date numbers if available, or start date, or a sample date format with numbers
  const endDatePlaceholder = useMemo(() => {
    if (isOpenEndedContract) return getCurrentDmyDatePlaceholder();
    if (predictedEndDmy) {
      return predictedEndDmy;
    }
    if (effectiveStartDate) {
      return formatIsoToDmy(effectiveStartDate);
    }
    return getCurrentDmyDatePlaceholder();
  }, [isOpenEndedContract, predictedEndDmy, effectiveStartDate]);

  // Auto-populate contract_end_date if contract_type has period and effectiveStartDate exists but end date is empty
  useEffect(() => {
    if (form.contract_type && !form.contract_end_date && !form.fdc_end_date) {
      if (isOpenEndedContract) return;
      if (predictedEndIso) {
        onChange("contract_end_date", predictedEndIso);
        onChange("fdc_end_date", predictedEndIso);
      }
    }
  }, [
    form.contract_type,
    form.contract_end_date,
    form.fdc_end_date,
    isOpenEndedContract,
    predictedEndIso,
    onChange,
  ]);

  const handleContractTypeChange = useCallback(
    (val: string) => {
      onChange("contract_type", val);
      if (!val) return;

      const lower = val.toLowerCase().trim();
      if (lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed")) {
        onChange("contract_end_date", "");
        onChange("fdc_end_date", "");
        return;
      }
      const start =
        form.contract_effective_date ||
        form.start_date ||
        form.join_date ||
        new Date().toISOString().split("T")[0];

      if (!form.contract_effective_date && (form.start_date || form.join_date)) {
        onChange("contract_effective_date", start);
      }

      const months = getContractPeriodMonths(val, rawContractTypes);
      if (months && months > 0 && start) {
        const computedEnd = calculateContractEndDate(start, months);
        if (computedEnd) {
          onChange("contract_end_date", computedEnd);
          onChange("fdc_end_date", computedEnd);
        }
      }
    },
    [form.contract_effective_date, form.start_date, form.join_date, rawContractTypes, onChange]
  );

  const handleEffectiveDateChange = useCallback(
    (val: string) => {
      onChange("contract_effective_date", val);
      if (!val || !form.contract_type) return;

      const lower = form.contract_type.toLowerCase().trim();
      if (lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed")) {
        return;
      }

      const months = getContractPeriodMonths(form.contract_type, rawContractTypes);
      if (months && months > 0) {
        const computedEnd = calculateContractEndDate(val, months);
        if (computedEnd) {
          onChange("contract_end_date", computedEnd);
          onChange("fdc_end_date", computedEnd);
        }
      }
    },
    [form.contract_type, rawContractTypes, onChange]
  );

  return (
    <div className="pt-6 border-t border-border w-full space-y-4">
      <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("Contract Info")}</h3>

      <div className="space-y-3 max-w-xl">
        {/* 1. Contract Type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Contract Type")}<span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2">
            <SearchableSelect
              options={contractTypes}
              value={form.contract_type || ""}
              onChange={handleContractTypeChange}
              placeholder={$ui("Select Contract Type")}
              searchPlaceholder="Search contract type..."
              showClear
            />
          </div>
        </div>

        {/* 2. Effective Date */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Effective Date")}<span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2">
            <DatePickerDMY
              required
              value={form.contract_effective_date || form.start_date || ""}
              onChange={handleEffectiveDateChange}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        {/* 3. End Date */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("End Date")}{!isOpenEndedContract && <span className="text-rose-500">*</span>}
          </label>
          <div className="sm:col-span-2">
            {isOpenEndedContract ? (
              <div className="flex w-full px-3 py-1.5 items-center bg-muted border border-input rounded text-xs font-medium text-foreground select-none">
                {$ui("Never")}
              </div>
            ) : (
              <DatePickerDMY
                placeholder={$ui(endDatePlaceholder)}
                value={form.contract_end_date || form.fdc_end_date || ""}
                onChange={(val) => {
                  onChange("contract_end_date", val);
                  onChange("fdc_end_date", val);
                }}
                className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            )}
          </div>
        </div>

        {/* 4. Salary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Salary")}<span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2 flex rounded border border-input bg-white overflow-hidden focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
            <span className="px-2.5 py-1.5 bg-muted text-foreground text-xs border-r border-input select-none">
              {form.contract_rate_currency || "USD"}
            </span>
            <input
              type="number"
              value={form.contract_rate ?? 0}
              onChange={(e) => onChange("contract_rate", e.target.value)}
              placeholder="0"
              className="flex-1 px-3 py-1.5 text-xs font-mono text-foreground focus:outline-none"
            />
            <span className="px-2.5 py-1.5 bg-muted text-foreground text-xs border-l border-input select-none">
              {form.contract_rate_frequency || $ui("Monthly")}
            </span>
          </div>
        </div>

        {/* 5. Salary After Probation */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Salary After Probation")}<span className="text-rose-500">*</span>
          </label>
          <div className="sm:col-span-2 flex rounded border border-input bg-white overflow-hidden focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
            <span className="px-2.5 py-1.5 bg-muted text-foreground text-xs border-r border-input select-none">
              {form.contract_rate_after_currency || "USD"}
            </span>
            <input
              type="number"
              value={form.contract_rate_after ?? 0}
              onChange={(e) => onChange("contract_rate_after", e.target.value)}
              placeholder="0"
              className="flex-1 px-3 py-1.5 text-xs font-mono text-foreground focus:outline-none"
            />
            <span className="px-2.5 py-1.5 bg-muted text-foreground text-xs border-l border-input select-none">
              {form.contract_rate_after_frequency || $ui("Monthly")}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
          <label htmlFor="employee-annual-leave-days" className="text-xs font-normal text-foreground sm:text-right sm:pr-4">
            {$ui("Annual Leave Days")}
          </label>
          <div className="sm:col-span-2 flex rounded border border-input bg-white overflow-hidden focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
            <input
              id="employee-annual-leave-days"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={form.annual_leave_days ?? ""}
              onChange={(e) => onChange("annual_leave_days", e.target.value.replace(/\D/g, "").slice(0, 3))}
              placeholder="18"
              className="flex-1 px-3 py-1.5 text-xs font-mono text-foreground focus:outline-none"
            />
            <span className="px-2.5 py-1.5 bg-muted text-foreground text-xs border-l border-input select-none">
              {$ui("days / year")}
            </span>
          </div>
        </div>

        {/* 6. Remark */}
        <div className="grid grid-cols-1 sm:grid-cols-3 items-start gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4 pt-1.5">{$ui("Remark")}</label>
          <div className="sm:col-span-2">
            <textarea
              rows={3}
              value={form.contract_remark || ""}
              onChange={(e) => onChange("contract_remark", e.target.value)}
              placeholder={$ui("Remark")}
              className="w-full px-3 py-1.5 bg-white border border-input rounded text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>
      </div>
    </div>
  );
});
