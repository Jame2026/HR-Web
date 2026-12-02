import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useMemo } from "react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { getCurrentDmyDatePlaceholder } from "@/components/common/datePlaceholders";
import { FieldRow } from "./FieldRow";
import {
  getContractPeriodMonths,
  calculateContractEndDate,
  formatIsoToDmy,
  type ContractTypeRef,
} from "../../utils/contractDateUtils";

interface Props {
  contractType: string;
  setContractType: (value: string) => void;
  contractTypes: string[];
  contractStartDate: string;
  setContractStartDate: (value: string) => void;
  contractEndDate: string;
  setContractEndDate: (value: string) => void;
  salaryAfterProbation: string;
  setSalaryAfterProbation: (value: string) => void;
  salaryAfterCurrency?: string;
  setSalaryAfterCurrency?: (value: string) => void;
  salaryAfterFreq?: string;
  setSalaryAfterFreq?: (value: string) => void;
  rawContractTypes?: ContractTypeRef[];
  /** Read-only display of the employee's current contract outside a change-contract status. */
  disabled?: boolean;
}

export const ChangeStatusContractFields: React.FC<Props> = ({
  contractType,
  setContractType,
  contractTypes,
  contractStartDate,
  setContractStartDate,
  contractEndDate,
  setContractEndDate,
  salaryAfterProbation,
  setSalaryAfterProbation,
  salaryAfterCurrency = "USD",
  setSalaryAfterCurrency,
  salaryAfterFreq = "Monthly",
  setSalaryAfterFreq,
  rawContractTypes = [],
  disabled = false,
}) => {
  const $ui = useAppUiText();

  // UDC/permanent/unfixed contracts have no end date — they run indefinitely ("Never").
  const isOpenEndedContract = useMemo(() => {
    const lower = contractType.toLowerCase().trim();
    return lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed");
  }, [contractType]);

  const periodMonths = useMemo(
    () => getContractPeriodMonths(contractType, rawContractTypes),
    [contractType, rawContractTypes]
  );

  const predictedEndIso = useMemo(() => {
    if (!contractStartDate || !periodMonths || periodMonths <= 0) return "";
    return calculateContractEndDate(contractStartDate, periodMonths);
  }, [contractStartDate, periodMonths]);

  const predictedEndDmy = useMemo(() => {
    if (!predictedEndIso) return "";
    return formatIsoToDmy(predictedEndIso);
  }, [predictedEndIso]);

  const endDatePlaceholder = useMemo(() => {
    if (predictedEndDmy) {
      return predictedEndDmy;
    }
    return getCurrentDmyDatePlaceholder();
  }, [predictedEndDmy]);

  const handleContractTypeChange = (val: string) => {
    if (disabled) return;
    setContractType(val);
    if (!val) return;
    const lower = val.toLowerCase().trim();
    if (lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed")) {
      setContractEndDate("");
      return;
    }
    const start = contractStartDate || new Date().toISOString().split("T")[0];
    if (!contractStartDate) {
      setContractStartDate(start);
    }
    const months = getContractPeriodMonths(val, rawContractTypes);
    if (months && months > 0 && start) {
      const computedEnd = calculateContractEndDate(start, months);
      if (computedEnd) {
        setContractEndDate(computedEnd);
      }
    }
  };

  const handleStartDateChange = (val: string) => {
    if (disabled) return;
    setContractStartDate(val);
    if (!val || !contractType) return;
    const lower = contractType.toLowerCase().trim();
    if (lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed")) {
      return;
    }
    const months = getContractPeriodMonths(contractType, rawContractTypes);
    if (months && months > 0) {
      const computedEnd = calculateContractEndDate(val, months);
      if (computedEnd) {
        setContractEndDate(computedEnd);
      }
    }
  };

  return (
    <div>
      <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">
        {$ui("CONTRACT INFO")}
      </h3>

      <div className="space-y-[14px]">
        {/* 1. Contract Type * */}
        <FieldRow label={$ui("Contract Type")} required={!disabled}>
          <SearchableSelect
            options={contractTypes}
            value={contractType}
            onChange={handleContractTypeChange}
            placeholder={$ui("Select Contract Type")}
            searchPlaceholder="Search contract type..."
            disabled={disabled}
          />
        </FieldRow>

        {/* 2. Start Date * */}
        <FieldRow label={$ui("Start Date")} required={!disabled}>
          <DatePickerDMY
            required
            disabled={disabled}
            value={contractStartDate}
            onChange={handleStartDateChange}
            className="w-full px-3.5 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] font-medium disabled:bg-muted disabled:cursor-not-allowed"
          />
        </FieldRow>

        {/* 3. End Date * */}
        <FieldRow label={$ui("End Date")} required={!isOpenEndedContract && !disabled}>
          {isOpenEndedContract ? (
            <div className="flex w-full px-3.5 h-[36px] items-center border border-slate-200 dark:border-border rounded-[6px] bg-muted text-foreground text-sm font-medium select-none">
              {$ui("Never")}
            </div>
          ) : (
            <DatePickerDMY
              required
              disabled={disabled}
              placeholder={endDatePlaceholder}
              value={contractEndDate}
              onChange={setContractEndDate}
              className="w-full px-3.5 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7] font-medium disabled:bg-muted disabled:cursor-not-allowed"
            />
          )}
        </FieldRow>

        {/* 4. Rate After Probation */}
        <FieldRow label={$ui("Rate After Probation")}>
          <div className={`flex h-[36px] rounded-[6px] border border-slate-200 dark:border-border overflow-hidden ${disabled ? "bg-muted" : "bg-white dark:bg-background focus-within:border-[#0284c7] focus-within:ring-1 focus-within:ring-[#0284c7]"}`}>
            <span className="px-3.5 flex items-center bg-muted text-foreground text-sm border-r border-slate-200 dark:border-border select-none font-medium">
              {salaryAfterCurrency || "USD"}
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={salaryAfterProbation}
              onChange={(e) => setSalaryAfterProbation(e.target.value)}
              placeholder="0"
              disabled={disabled}
              className="flex-1 px-3.5 text-sm font-mono text-foreground focus:outline-none bg-transparent disabled:cursor-not-allowed"
            />
            <select
              value={salaryAfterFreq || "Monthly"}
              onChange={(e) => setSalaryAfterFreq?.(e.target.value)}
              disabled={disabled}
              className="px-3.5 flex items-center bg-muted text-foreground text-sm border-l border-slate-200 dark:border-border focus:outline-none cursor-pointer disabled:cursor-not-allowed"
            >
              <option value="Monthly">{$ui("Monthly")}</option>
              <option value="Hourly">{$ui("Hourly")}</option>
              <option value="Daily">{$ui("Daily")}</option>
              <option value="Weekly">{$ui("Weekly")}</option>
              <option value="Yearly">{$ui("Yearly")}</option>
            </select>
          </div>
        </FieldRow>
      </div>
    </div>
  );
};
