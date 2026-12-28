import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, useRef } from "react";
import { useAuth } from "@/features/auth";
import { toast } from "@/components/Toast";
import type { BranchOption } from "./types";
import { submitChangeStatus } from "./changeStatusSubmit";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { useChangeStatusMasterData } from "./useChangeStatusMasterData";
import { changedMovementFields, trackMovementFields, mergeRateItemSettings, useChangeStatusFields } from "./useChangeStatusFields";
import { getStoredChangeStatusTypes } from "@/features/employees-hr/status-changes/settings/useChangeStatusTypes";
import { movementSaveMessage, fetchLatestContractForEmployee, type LatestContractInfo } from "@/features/employees-hr/status-changes/services/movementService";

interface UseChangeStatusFormParams {
  isOpen: boolean;
  employees: any[];
  branches?: BranchOption[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  preselectedEmployeeId?: string;
  preselectedStatusType?: string;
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
  preselectedStatusType,
  onSuccess,
  onClose,
}: UseChangeStatusFormParams) {
  const { user } = useAuth();
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [empSearchQuery, setEmpSearchQuery] = useState<string>("");
  const [isEmpDropdownOpen, setIsEmpDropdownOpen] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestContract, setLatestContract] = useState<LatestContractInfo | null>(null);
  const [latestContractEmpId, setLatestContractEmpId] = useState<string>("");

  const empDropdownRef = useRef<HTMLDivElement>(null);
  const contractContextRef = useRef<string>("");
  const fields = useChangeStatusFields(isOpen);
  const dirtyBaseline = useRef(new Map<string, unknown>());
  const supervisorId = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const employeeBaseline = useRef<{ key: string; employee: any }>({ key: "", employee: null });
  const employeeKey = `${isOpen}|${selectedEmpId}`;
  if (employeeBaseline.current.key !== employeeKey) {
    employeeBaseline.current = { key: employeeKey, employee: employees.find((e) => e.id === selectedEmpId) || null };
    dirtyBaseline.current.clear();
  }
  const {
    resetFields,
    setStatusType,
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

  const selectedEmployee = employeeBaseline.current.employee;

  const isChangeContractType = useMemo(
    () => getStoredChangeStatusTypes().some(
      (type) => type.name === fields.statusType && type.change_contract
    ),
    [fields.statusType]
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
      contractContextRef.current = "";
      setSelectedEmpId(targetId);
      setErrorMsg(null);
      if (!targetId) {
        setEmpSearchQuery("");
        resetFields();
      }
      if (preselectedStatusType) setStatusType(preselectedStatusType);
    }
  }, [isOpen, preselectedEmployeeId, preselectedStatusType, resetFields, setStatusType]);

  useEffect(() => {
    if (selectedEmployee) {
      setEmpSearchQuery(formatKhmerFullName(selectedEmployee));
      const branchName = selectedEmployee.branches?.name || selectedEmployee.bu_full_name || selectedEmployee.company ||
        masterData.buList.find((b) => b.id === selectedEmployee.branch_id)?.name || "";
      setBu(selectedEmployee.branch_id || branchName);
      setSite(selectedEmployee.default_work_location_id || selectedEmployee.work_locations?.name || selectedEmployee.site || "");
      supervisorId.current = selectedEmployee.reports_to || null;
      setDivision(selectedEmployee.division || "");
      setDepartment(selectedEmployee.department || "");
      setPosition(selectedEmployee.position || selectedEmployee.role || "");
      setEmployeeType(selectedEmployee.employment_type || selectedEmployee.employee_type || "");
      setEmployeeLevel(selectedEmployee.employee_level || selectedEmployee.level || "");
      setSupervisor(selectedEmployee.line_manager || "");
      setHeadOfDepartment(selectedEmployee.head_of_department || "");
      setHeadOfDepartmentId(selectedEmployee.head_of_department_id || "");
      setSalaryType(selectedEmployee.payroll_structure || "");
      const curSal = selectedEmployee.basic_salary != null ? String(selectedEmployee.basic_salary) :
        selectedEmployee.contract_rate != null ? String(selectedEmployee.contract_rate) : "";
      setSalary(curSal);
      setSalaryAfterProbation(selectedEmployee.contract_rate_after != null ? String(selectedEmployee.contract_rate_after) : "");
      setSalaryAfterCurrency(selectedEmployee.contract_rate_after_currency || "USD");
      setSalaryAfterFreq(selectedEmployee.contract_rate_after_frequency || "Monthly");
    }
  }, [selectedEmployee, masterData.buList, setBu, setSite, setDivision, setDepartment, setPosition, setEmployeeType, setEmployeeLevel, setSupervisor, setHeadOfDepartment, setHeadOfDepartmentId, setSalaryType, setSalary, setContractType, setContractStartDate, setContractEndDate, setSalaryAfterProbation, setSalaryAfterCurrency, setSalaryAfterFreq]);

  // Load the current employee contract, never a future history entry.
  useEffect(() => {
    if (!selectedEmployee) {
      setLatestContract(null);
      setLatestContractEmpId("");
      return;
    }
    let cancelled = false;
    fetchLatestContractForEmployee(selectedEmployee.id).then((contract) => {
      if (cancelled) return;
      setLatestContract(contract);
      setLatestContractEmpId(selectedEmployee.id);
    }).catch((error) => {
      if (!cancelled) toast(appUiText("Error"), error.message || "Could not load the current contract.", "error");
    });
    return () => { cancelled = true; };
  }, [selectedEmployee]);

  // Selecting an employee shows their latest contract. A "change contract" status type is the one
  // case where that fetched contract must be cleared so the new contract can be entered.
  useEffect(() => {
    if (!selectedEmployee) return;

    const fetched = latestContractEmpId === selectedEmployee.id ? latestContract : null;
    const source = fetched ?? {
      contractType: selectedEmployee.contract_type || "",
      startDate: selectedEmployee.contract_effective_date || "",
      endDate: selectedEmployee.contract_end_date || selectedEmployee.fdc_end_date || "",
      movementId: null,
    };

    const contextKey = isChangeContractType
      ? `${selectedEmployee.id}|${fields.statusType}|new-contract`
      : `${selectedEmployee.id}|${fields.statusType}|${fetched ? "current" : "employee"}`;
    if (contractContextRef.current === contextKey) return;
    contractContextRef.current = contextKey;

    if (isChangeContractType) {
      setContractType("");
      setContractStartDate(fields.effectiveDate || new Date().toISOString().split("T")[0]);
      setContractEndDate("");
      // Clear the employee's Rate After Probation so it is not carried into a contract change.
      setSalaryAfterProbation("");
      return;
    }

    setContractType(source.contractType);
    setContractStartDate(source.startDate);
    setContractEndDate(source.endDate);
    setSalaryAfterProbation(selectedEmployee.contract_rate_after != null ? String(selectedEmployee.contract_rate_after) : "");
  }, [selectedEmployee, fields.statusType, fields.effectiveDate, latestContract, latestContractEmpId, isChangeContractType, setContractType, setContractStartDate, setContractEndDate, setSalaryAfterProbation]);

  useEffect(() => {
    if (!isOpen || fields.rateItemsLoading || dirtyBaseline.current.has("rateItems")) return;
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
    if (submittingRef.current) return;
    if (!selectedEmployee) return setErrorMsg("Please select an employee first.");
    if (!fields.statusType) return setErrorMsg("Please select a status type.");
    if (!fields.effectiveDate) return setErrorMsg("Please select an effective date.");

    submittingRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const dirtyFields = changedMovementFields(fields, dirtyBaseline.current);
      if (dirtyBaseline.current.has("supervisor") && supervisorId.current !== (selectedEmployee.reports_to || null)) dirtyFields.push("supervisor");
      const saved = await submitChangeStatus({
        dirtyFields,
        supervisorId: supervisorId.current,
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
      toast(appUiText("Status Change"), movementSaveMessage(saved), saved.application_status === "blocked" ? "error" : "success");
      onSuccess?.();
      onClose();
    } catch (err: any) {
      const message = err?.message || "Failed to record status change. Please try again.";
      setErrorMsg(message);
      toast(appUiText("Error"), message, "error");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const tracked = trackMovementFields(fields, dirtyBaseline.current);
  return {
    ...tracked,
    setSupervisor: (name: string, id?: string) => {
      tracked.setSupervisor(name);
      supervisorId.current = id || null;
    },
    designation: fields.position,
    setDesignation: tracked.setPosition,
    selectedEmpId, setSelectedEmpId,
    isChangeContractType,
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
