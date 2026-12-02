import { useState, useRef, useEffect, useCallback } from "react";
import { useEmployeeRateItems } from "../../settings/useEmployeeRateItems";
import type { EmployeeRateItem } from "../../types";

// The setup list defines names/order/remarks; saved values supply amounts.
export { mergeRateItemSettings } from "../../settings/rateItemSettings";

// Only UI setters are wrapped; asynchronous prefill uses the original setters. A value
// changed and then restored is omitted, even if a background employee refresh arrives.
export function trackMovementFields<T extends Record<string, any>>(fields: T, baseline: Map<string, unknown>): T {
  const tracked = { ...fields };
  for (const key of Object.keys(fields)) {
    const setter = `set${key[0].toUpperCase()}${key.slice(1)}`;
    if (typeof fields[setter] !== "function") continue;
    (tracked as Record<string, any>)[setter] = (value: unknown) => {
      if (!baseline.has(key)) baseline.set(key, fields[key]);
      fields[setter](value);
    };
  }
  return tracked;
}

export function changedMovementFields(fields: Record<string, unknown>, baseline: Map<string, unknown>): string[] {
  return [...baseline].filter(([key, value]) => JSON.stringify(fields[key]) !== JSON.stringify(value)).map(([key]) => key);
}

export function useChangeStatusFields(isOpen: boolean) {
  const { rateItems: rateItemSettings, loading: rateItemsLoading } = useEmployeeRateItems(isOpen);
  // Nothing is assumed before an employee is chosen: an empty value shows the picker placeholder
  // instead of a fabricated status, date, employee type or salary type.
  const [statusType, setStatusType] = useState<string>("");
  const [effectiveDate, setEffectiveDate] = useState<string>("");
  const [bu, setBu] = useState<string>("");
  const [site, setSite] = useState<string>("");
  const [division, setDivision] = useState<string>("");
  const [department, setDepartment] = useState<string>("");
  const [position, setPosition] = useState<string>("");
  const [employeeType, setEmployeeType] = useState<string>("");
  const [employeeLevel, setEmployeeLevel] = useState<string>("");
  const [supervisor, setSupervisor] = useState<string>("");
  const [headOfDepartment, setHeadOfDepartment] = useState<string>("");
  const [headOfDepartmentId, setHeadOfDepartmentId] = useState<string>("");
  const [isSupervisorDropdownOpen, setIsSupervisorDropdownOpen] = useState<boolean>(false);
  const [salaryType, setSalaryType] = useState<string>("");
  const [salary, setSalary] = useState<string>("");
  const [contractType, setContractType] = useState<string>("");
  const [contractStartDate, setContractStartDate] = useState<string>("");
  const [contractEndDate, setContractEndDate] = useState<string>("");
  const [salaryAfterProbation, setSalaryAfterProbation] = useState<string>("");
  const [salaryAfterCurrency, setSalaryAfterCurrency] = useState<string>("USD");
  const [salaryAfterFreq, setSalaryAfterFreq] = useState<string>("Monthly");
  const [rateItems, setRateItems] = useState<EmployeeRateItem[]>([]);
  const [remark, setRemark] = useState<string>("");
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

  const supervisorDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (supervisorDropdownRef.current && !supervisorDropdownRef.current.contains(e.target as Node)) {
        setIsSupervisorDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const resetFields = useCallback(() => {
    setStatusType("");
    setEffectiveDate("");
    setBu("");
    setSite("");
    setDivision("");
    setDepartment("");
    setPosition("");
    setEmployeeType("");
    setEmployeeLevel("");
    setSupervisor("");
    setHeadOfDepartment("");
    setHeadOfDepartmentId("");
    setSalaryType("");
    setSalary("");
    setContractType("");
    setContractStartDate("");
    setContractEndDate("");
    setSalaryAfterProbation("");
    setSalaryAfterCurrency("USD");
    setSalaryAfterFreq("Monthly");
    setRateItems([]);
    setRemark("");
    setAttachmentFile(null);
  }, []);

  return {
    statusType, setStatusType,
    effectiveDate, setEffectiveDate,
    bu, setBu,
    site, setSite,
    division, setDivision,
    department, setDepartment,
    position, setPosition,
    employeeType, setEmployeeType,
    employeeLevel, setEmployeeLevel,
    supervisor, setSupervisor,
    headOfDepartment, setHeadOfDepartment,
    headOfDepartmentId, setHeadOfDepartmentId,
    isSupervisorDropdownOpen, setIsSupervisorDropdownOpen,
    supervisorDropdownRef,
    salaryType, setSalaryType,
    salary, setSalary,
    contractType, setContractType,
    contractStartDate, setContractStartDate,
    contractEndDate, setContractEndDate,
    salaryAfterProbation, setSalaryAfterProbation,
    salaryAfterCurrency, setSalaryAfterCurrency,
    salaryAfterFreq, setSalaryAfterFreq,
    rateItems, setRateItems, rateItemSettings, rateItemsLoading,
    remark, setRemark,
    attachmentFile, setAttachmentFile,
    resetFields,
  };
}
