import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, useRef } from "react";
import { useAuth } from "@/features/auth";
import { toast } from "@/components/Toast";
import type { BranchOption } from "./types";
import { submitChangeStatus } from "./changeStatusSubmit";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { useChangeStatusMasterData } from "./useChangeStatusMasterData";
import { mergeRateItemSettings, useChangeStatusFields } from "./useChangeStatusFields";

interface UseChangeStatusFormParams {
  isOpen: boolean;
  employees: any[];
  branches?: BranchOption[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  preselectedEmployeeId?: string;
  onSuccess?: () => void;
  onClose: () => void;
}

export function useChangeStatusForm({
  isOpen,
  employees,
  branches = [],
  divisions = [],
  departments = [],
  positions = [],
  preselectedEmployeeId,
  onSuccess,
  onClose,
}: UseChangeStatusFormParams) {
  const { user } = useAuth();
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [empSearchQuery, setEmpSearchQuery] = useState<string>("");
  const [isEmpDropdownOpen, setIsEmpDropdownOpen] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const empDropdownRef = useRef<HTMLDivElement>(null);
  const fields = useChangeStatusFields(isOpen);
  const {
    resetFields,
    setBu,
    setSite,
    setDivision,
    setDepartment,
    setPosition,
    setEmployeeType,
    setEmployeeLevel,
    setSupervisor,
    setHeadOfDepartment,
    setHeadOfDepartmentId,
    setSalaryType,
    setSalary,
    setContractType,
    setContractStartDate,
    setContractEndDate,
    setSalaryAfterProbation,
    setSalaryAfterCurrency,
    setSalaryAfterFreq,
    setRateItems,
  } = fields;

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) || null,
    [employees, selectedEmpId]
  );

  const masterData = useChangeStatusMasterData({
    branches,
    divisions,
    departments,
    positions,
    employees,
    selectedEmployee,
    bu: fields.bu,
    site: fields.site,
    division: fields.division,
    department: fields.department,
    position: fields.position,
    employeeLevel: fields.employeeLevel,
    isOpen,
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (empDropdownRef.current && !empDropdownRef.current.contains(e.target as Node)) {
        setIsEmpDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      const targetId = preselectedEmployeeId || "";
      setSelectedEmpId(targetId);
      setErrorMsg(null);
      if (!targetId) {
        setEmpSearchQuery("");
        resetFields();
      }
    }
  }, [isOpen, preselectedEmployeeId, resetFields]);

  useEffect(() => {
    if (selectedEmployee) {
      setEmpSearchQuery(formatKhmerFullName(selectedEmployee));
      const branchName = selectedEmployee.branches?.name || selectedEmployee.bu_full_name || selectedEmployee.company ||
        masterData.buList.find((b) => b.id === selectedEmployee.branch_id)?.name || "";
      setBu(branchName);
      setSite(selectedEmployee.work_locations?.name || selectedEmployee.site || "");
      setDivision(selectedEmployee.division || "");
      setDepartment(selectedEmployee.department || "");
      setPosition(selectedEmployee.position || selectedEmployee.role || "");
      setEmployeeType(selectedEmployee.employment_type || "FULL-TIME");
      setEmployeeLevel(selectedEmployee.employee_level || selectedEmployee.level || "");
      setSupervisor(selectedEmployee.line_manager || "");
      setHeadOfDepartment(selectedEmployee.head_of_department || "");
      setHeadOfDepartmentId(selectedEmployee.head_of_department_id || "");
      setSalaryType(selectedEmployee.contract_rate_type || "Gross");
      const curSal = selectedEmployee.basic_salary != null ? String(selectedEmployee.basic_salary) :
        selectedEmployee.contract_rate != null ? String(selectedEmployee.contract_rate) : "";
      setSalary(curSal);
      setContractType(selectedEmployee.contract_type || "");
      const cStart = selectedEmployee.contract_effective_date || selectedEmployee.contract_start_date || selectedEmployee.start_date || selectedEmployee.join_date || fields.effectiveDate;
      setContractStartDate(cStart || "");
      const cEnd = selectedEmployee.contract_end_date || selectedEmployee.fdc_end_date || "";
      setContractEndDate(cEnd || "");
      setSalaryAfterProbation(selectedEmployee.contract_rate_after != null ? String(selectedEmployee.contract_rate_after) : "");
      setSalaryAfterCurrency(selectedEmployee.contract_rate_after_currency || "USD");
      setSalaryAfterFreq(selectedEmployee.contract_rate_after_frequency || "Monthly");
    }
  }, [selectedEmployee, masterData.buList, setBu, setSite, setDivision, setDepartment, setPosition, setEmployeeType, setEmployeeLevel, setSupervisor, setHeadOfDepartment, setHeadOfDepartmentId, setSalaryType, setSalary, setContractType, setContractStartDate, setContractEndDate, setSalaryAfterProbation, setSalaryAfterCurrency, setSalaryAfterFreq, fields.effectiveDate]);

  useEffect(() => {
    if (!isOpen || fields.rateItemsLoading) return;
    setRateItems(mergeRateItemSettings(fields.rateItemSettings, selectedEmployee?.rate_items || []));
  }, [isOpen, selectedEmployee, fields.rateItemSettings, fields.rateItemsLoading, setRateItems]);

  const filteredEmployees = useMemo(() => {
    const q = empSearchQuery.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e) => {
      const name = formatKhmerFullName(e).toLowerCase();
      const codeBu = (e.code_bu || e.branches?.name || e.bu_full_name || "").toLowerCase();
      const role = (e.role || "").toLowerCase();
      const dept = (e.department || "").toLowerCase();
      const empId = (e.employee_id || e.biometric_user_id || "").toString().toLowerCase();
      return name.includes(q) || codeBu.includes(q) || role.includes(q) || dept.includes(q) || empId.includes(q);
    });
  }, [employees, empSearchQuery]);

  const supervisorOptions = useMemo(() => employees.filter((e) => e.id !== selectedEmpId), [employees, selectedEmpId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return setErrorMsg("Please select an employee first.");
    if (!fields.statusType) return setErrorMsg("Please select a status type.");

    setSubmitting(true);
    setErrorMsg(null);

    try {
      await submitChangeStatus({
        selectedEmployee,
        statusType: fields.statusType,
        effectiveDate: fields.effectiveDate,
        bu: fields.bu,
        site: fields.site,
        division: fields.division,
        department: fields.department,
        position: fields.position,
        designation: fields.position,
        employeeType: fields.employeeType,
        employeeLevel: fields.employeeLevel,
        supervisor: fields.supervisor,
        headOfDepartment: fields.headOfDepartment,
        headOfDepartmentId: fields.headOfDepartmentId,
        salaryType: fields.salaryType,
        salary: fields.salary,
        contractType: fields.contractType,
        contractStartDate: fields.contractStartDate,
        contractEndDate: fields.contractEndDate,
        salaryAfterProbation: fields.salaryAfterProbation,
        salaryAfterCurrency: fields.salaryAfterCurrency,
        salaryAfterFreq: fields.salaryAfterFreq,
        rateItems: fields.rateItems,
        remark: fields.remark,
        attachmentFile: fields.attachmentFile,
        allBuOptions: masterData.allBuOptions,
        dbWorkLocations: masterData.dbWorkLocations,
        user,
      });
      toast(appUiText("Success"), appUiText("Status change recorded for {{value0}}", { value0: (formatKhmerFullName(selectedEmployee)) }), "success");
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to record status change. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    ...fields,
    designation: fields.position,
    setDesignation: fields.setPosition,
    selectedEmpId, setSelectedEmpId,
    empSearchQuery, setEmpSearchQuery,
    isEmpDropdownOpen, setIsEmpDropdownOpen,
    empDropdownRef,
    submitting, errorMsg,
    selectedEmployee, filteredEmployees, supervisorOptions,
    allBuOptions: masterData.allBuOptions,
    allDivisionOptions: masterData.allDivisionOptions,
    allDepartmentOptions: masterData.allDepartmentOptions,
    allPositionOptions: masterData.allPositionOptions,
    allEmployeeLevelOptions: masterData.allEmployeeLevelOptions,
    siteOptions: masterData.siteOptions,
    contractTypes: Array.from(new Set([...masterData.contractTypes, fields.contractType].filter(Boolean))),
    rawContractTypes: masterData.rawContractTypes || [],
    reloadBranches: masterData.reloadBranches,
    reloadDivisions: masterData.reloadDivisions,
    reloadDepartments: masterData.reloadDepartments,
    reloadPositions: masterData.reloadPositions,
    reloadEmployeeLevels: masterData.reloadEmployeeLevels,
    reloadWorkLocations: masterData.reloadWorkLocations,
    handleSubmit,
  };
}
