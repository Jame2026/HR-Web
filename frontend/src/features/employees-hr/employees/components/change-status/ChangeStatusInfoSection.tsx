import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { type RefObject } from "react";
import { type BranchOption } from "./types";
import { ChangeStatusOrgFields } from "./ChangeStatusOrgFields";
import { ChangeStatusCompFields } from "./ChangeStatusCompFields";
import { ChangeStatusContractFields } from "./ChangeStatusContractFields";
import { CompRateItemsSection } from "../add-employee/comp-tab/CompRateItemsSection";
import type { EmployeeRateItem } from "../../types";
import type { ContractTypeRef } from "../../utils/contractDateUtils";

interface Props {
  statusType: string;
  setStatusType: (v: string) => void;
  effectiveDate: string;
  setEffectiveDate: (v: string) => void;
  bu?: string;
  setBu?: (v: string) => void;
  site: string;
  setSite: (v: string) => void;
  division?: string;
  setDivision?: (v: string) => void;
  department: string;
  setDepartment: (v: string) => void;
  position?: string;
  setPosition?: (v: string) => void;
  designation?: string;
  setDesignation?: (v: string) => void;
  employeeType: string;
  setEmployeeType: (v: string) => void;
  employeeLevel: string;
  setEmployeeLevel: (v: string) => void;
  supervisor: string;
  setSupervisor: (v: string, employeeId?: string) => void;
  headOfDepartment: string;
  headOfDepartmentId: string;
  setHeadOfDepartment: (v: string) => void;
  setHeadOfDepartmentId: (v: string) => void;
  isSupervisorDropdownOpen: boolean;
  setIsSupervisorDropdownOpen: (v: boolean) => void;
  supervisorDropdownRef: RefObject<HTMLDivElement | null>;
  salaryType: string;
  setSalaryType: (v: string) => void;
  salary: string;
  setSalary: (v: string) => void;
  contractType: string;
  setContractType: (v: string) => void;
  contractTypes: string[];
  contractStartDate?: string;
  setContractStartDate?: (v: string) => void;
  contractEndDate?: string;
  setContractEndDate?: (v: string) => void;
  salaryAfterProbation: string;
  setSalaryAfterProbation: (v: string) => void;
  salaryAfterCurrency?: string;
  setSalaryAfterCurrency?: (v: string) => void;
  salaryAfterFreq?: string;
  setSalaryAfterFreq?: (v: string) => void;
  rateItems: EmployeeRateItem[];
  setRateItems: (items: EmployeeRateItem[]) => void;
  rateItemsLoading: boolean;
  rawContractTypes?: ContractTypeRef[];
  /** Contract fields are only editable for change-contract status types. */
  contractEditable?: boolean;
  remark: string;
  setRemark: (v: string) => void;
  buOptions: BranchOption[];
  siteOptions?: Array<string | { value: string; label: string }>;
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employeeLevels?: string[];
  supervisorOptions: any[];
  onReloadBranches?: () => void;
  onReloadSites?: () => void;
}

export const ChangeStatusInfoSection: React.FC<Props> = ({
  statusType, setStatusType,
  effectiveDate, setEffectiveDate,
  bu, setBu,
  site, setSite,
  division, setDivision,
  department, setDepartment,
  position, setPosition,
  designation, setDesignation,
  employeeType, setEmployeeType, employeeLevel, setEmployeeLevel,
  supervisor, setSupervisor,
  headOfDepartment, headOfDepartmentId, setHeadOfDepartment, setHeadOfDepartmentId,
  isSupervisorDropdownOpen, setIsSupervisorDropdownOpen,
  supervisorDropdownRef,
  salaryType, setSalaryType,
  salary, setSalary,
  contractType, setContractType, contractTypes,
  contractStartDate = "", setContractStartDate = () => {},
  contractEndDate = "", setContractEndDate = () => {},
  salaryAfterProbation, setSalaryAfterProbation,
  salaryAfterCurrency = "USD", setSalaryAfterCurrency,
  salaryAfterFreq = "Monthly", setSalaryAfterFreq,
  rateItems, setRateItems, rateItemsLoading,
  rawContractTypes = [],
  contractEditable = true,
  remark, setRemark,
  buOptions = [],
  siteOptions = [],
  divisions = [],
  departments = [],
  positions = [],
  employeeLevels = [],
  supervisorOptions,
  onReloadBranches,
  onReloadSites,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
        <h3 className="text-sm font-bold text-[#0284c7] uppercase tracking-wider mb-5">
          {$ui("CHANGE STATUS INFO")}
        </h3>

        <div className="space-y-[14px]">
          <ChangeStatusOrgFields
            statusType={statusType}
            setStatusType={setStatusType}
            effectiveDate={effectiveDate}
            setEffectiveDate={setEffectiveDate}
            bu={bu}
            setBu={setBu}
            site={site}
            setSite={setSite}
            division={division}
            setDivision={setDivision}
            department={department}
            setDepartment={setDepartment}
            position={position}
            setPosition={setPosition}
            designation={designation}
            setDesignation={setDesignation}
            employeeType={employeeType}
            setEmployeeType={setEmployeeType}
            employeeLevel={employeeLevel}
            setEmployeeLevel={setEmployeeLevel}
            buOptions={buOptions}
            siteOptions={siteOptions}
            divisions={divisions}
            departments={departments}
            positions={positions}
            employeeLevels={employeeLevels}
            onReloadBranches={onReloadBranches}
            onReloadSites={onReloadSites}
          />

          <ChangeStatusCompFields
            supervisor={supervisor}
            setSupervisor={setSupervisor}
            headOfDepartment={headOfDepartment}
            headOfDepartmentId={headOfDepartmentId}
            setHeadOfDepartment={setHeadOfDepartment}
            setHeadOfDepartmentId={setHeadOfDepartmentId}
            isSupervisorDropdownOpen={isSupervisorDropdownOpen}
            setIsSupervisorDropdownOpen={setIsSupervisorDropdownOpen}
            supervisorDropdownRef={supervisorDropdownRef}
            supervisorOptions={supervisorOptions}
            salaryType={salaryType}
            setSalaryType={setSalaryType}
            salary={salary}
            setSalary={setSalary}
            remark={remark}
            setRemark={setRemark}
          />
        </div>
      </div>

      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
        <ChangeStatusContractFields
          contractType={contractType}
          setContractType={setContractType}
          contractTypes={contractTypes}
          contractStartDate={contractStartDate}
          setContractStartDate={setContractStartDate}
          contractEndDate={contractEndDate}
          setContractEndDate={setContractEndDate}
          salaryAfterProbation={salaryAfterProbation}
          setSalaryAfterProbation={setSalaryAfterProbation}
          salaryAfterCurrency={salaryAfterCurrency}
          setSalaryAfterCurrency={setSalaryAfterCurrency}
          salaryAfterFreq={salaryAfterFreq}
          setSalaryAfterFreq={setSalaryAfterFreq}
          rawContractTypes={rawContractTypes}
          disabled={!contractEditable}
        />
      </div>

      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-6 shadow-xs">
        <CompRateItemsSection
          rateItems={rateItems}
          loading={rateItemsLoading}
          onRateItemChange={(idx, field, value) => {
            const updated = [...rateItems];
            updated[idx] = { ...updated[idx], [field]: value };
            setRateItems(updated);
          }}
        />
      </div>
    </div>
  );
};
