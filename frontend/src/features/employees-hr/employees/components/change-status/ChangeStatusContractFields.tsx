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
}) => {
  const $ui = useAppUiText();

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
    if (contractType) {
      const lower = contractType.toLowerCase().trim();
      if (lower.includes("udc") || lower.includes("permanent") || lower.includes("unfixed")) {
        return getCurrentDmyDatePlaceholder();
      }
    }
    if (predictedEndDmy) {
      return predictedEndDmy;
    }
    return getCurrentDmyDatePlaceholder();
  }, [contractType, predictedEndDmy]);

  const handleContractTypeChange = (val: string) => {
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
      <h3 className="text-[11px] font-bold text-[#0284c7] uppercase tracking-wider mb-3">
        {$ui("CONTRACT INFO")}
      </h3>

      <div className="space-y-2.5">
        {/* 1. Contract Type * */}
        <FieldRow label={$ui("Contract Type")} required>
          <SearchableSelect
            options={contractTypes}
            value={contractType}
            onChange={handleContractTypeChange}
            placeholder={$ui("Select Contract Type")}
            searchPlaceholder="Search contract type..."
          />
        </FieldRow>

        {/* 2. Start Date * */}
        <FieldRow label={$ui("Start Date")} required>
          <DatePickerDMY
            required
            value={contractStartDate}
            onChange={handleStartDateChange}
            className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-[#0284c7]"
          />
        </FieldRow>

        {/* 3. End Date * */}
        <FieldRow label={$ui("End Date")} required>
          <DatePickerDMY
            required
            placeholder={endDatePlaceholder}
            value={contractEndDate}
            onChange={setContractEndDate}
            className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-[#0284c7]"
          />
        </FieldRow>

        {/* 4. Rate After Probation */}
        <FieldRow label={$ui("Rate After Probation")}>
          <div className="flex rounded border border-input bg-white overflow-hidden focus-within:border-[#0284c7] focus-within:ring-1 focus-within:ring-[#0284c7]">
            <span className="px-2.5 py-1.5 bg-muted text-foreground text-xs border-r border-input select-none">
              {salaryAfterCurrency || "USD"}
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={salaryAfterProbation}
              onChange={(e) => setSalaryAfterProbation(e.target.value)}
              placeholder="0"
              className="flex-1 px-3 py-1.5 text-xs font-mono text-foreground focus:outline-none"
            />
            <select
              value={salaryAfterFreq || "Monthly"}
              onChange={(e) => setSalaryAfterFreq?.(e.target.value)}
              className="px-2.5 py-1.5 bg-muted text-foreground text-xs border-l border-input focus:outline-none cursor-pointer"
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
