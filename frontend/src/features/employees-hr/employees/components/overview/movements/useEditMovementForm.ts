import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Employee } from "../../../types";
import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";
import { saveMovementInfo } from "./editMovementService";
import { toast } from "@/components/Toast";
import { useChangeStatusMasterData } from "../../change-status/useChangeStatusMasterData";
import { mergeRateItemSettings, useChangeStatusFields } from "../../change-status/useChangeStatusFields";

interface UseEditMovementFormParams {
  open: boolean;
  employee: Employee;
  movement: EmployeeMovement | null;
  onSaved: (m: EmployeeMovement) => void;
  onClose: () => void;
}

export function useEditMovementForm({
  open,
  employee,
  movement,
  onSaved,
  onClose,
}: UseEditMovementFormParams) {
  const fields = useChangeStatusFields(open);
  const {
    setAttachmentFile,
    setStatusType,
    setEffectiveDate,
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
    setRemark,
  } = fields;
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [allEmployees, setAllEmployees] = useState<any[]>([]);

  const reloadEmployees = useCallback(() => {
    api.get<any[]>("/employees/approval-options")
      .then(setAllEmployees)
      .catch((error) => console.error("Could not load employees for movement editor:", error));
  }, []);

  const masterData = useChangeStatusMasterData({
    employees: allEmployees,
    selectedEmployee: employee,
    bu: fields.bu,
    site: fields.site,
    division: fields.division,
    department: fields.department,
    position: fields.position,
    employeeLevel: fields.employeeLevel,
    isOpen: open,
  });

  useEffect(() => {
    if (open) {
      reloadEmployees();
    }
  }, [open, reloadEmployees]);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setAttachmentFile(null);

    const newV = movement?.new_values || {};
    const initTitle = movement?.title || (
      movement?.movement_type === "promote" ? "Promotion" :
      movement?.movement_type === "pass_probation" ? "Pass Probation Confirmation" :
      movement?.movement_type === "salary_adjustment" ? "Salary Adjustment" :
      movement?.movement_type === "change_contract" ? "Contract Renewal / Extension" :
      movement?.movement_type === "demote" ? "Demotion" :
      movement?.movement_type === "transfer" ? "Inter-Branch Transfer" : "Promotion"
    );

    setStatusType(initTitle);
    setEffectiveDate(movement?.effective_date || employee.join_date || new Date().toISOString().split("T")[0]);

    const initialBu =
      newV.branch_name ||
      newV.bu ||
      employee.branches?.name ||
      employee.bu_full_name ||
      (employee as any).company ||
      employee.code_bu ||
      "";
    setBu(initialBu);
    setSite(newV.site || employee.work_locations?.name || employee.site || "");
    setDivision(newV.division || employee.division || "");
    setDepartment(newV.department || employee.department || "");
    setPosition(newV.position || newV.role || newV.designation || employee.position || employee.role || "");
    setEmployeeType(newV.employment_type || newV.employee_type || employee.employment_type || "FULL-TIME");
    setEmployeeLevel(newV.employee_level || newV.level || (employee as any).employee_level || (employee as any).level || "");
    setSupervisor(newV.supervisor || newV.line_manager || employee.line_manager || "");
    setHeadOfDepartment(newV.head_of_department || employee.head_of_department || "");
    setHeadOfDepartmentId(newV.head_of_department_id || employee.head_of_department_id || "");
    setSalaryType(newV.salary_type || (employee as any).contract_rate_type || "Gross");

    const rawSal =
      newV.new_salary != null ? String(newV.new_salary) :
      newV.basic_salary != null ? String(newV.basic_salary) :
      employee.basic_salary != null ? String(employee.basic_salary) :
      employee.contract_rate != null ? String(employee.contract_rate) : "";
    setSalary(rawSal);
    setContractType(newV.contract_type ?? employee.contract_type ?? "");
    const initStart = newV.contract_start_date || movement?.effective_date || employee.contract_effective_date || employee.join_date || "";
    setContractStartDate(initStart);
    const initEnd = newV.contract_end_date || employee.contract_end_date || employee.fdc_end_date || "";
    setContractEndDate(initEnd);
    const salaryAfter = newV.salary_after_probation ?? newV.salary_after_contract ?? employee.contract_rate_after;
    setSalaryAfterProbation(salaryAfter != null ? String(salaryAfter) : "");
    setSalaryAfterCurrency(newV.contract_rate_after_currency || employee.contract_rate_after_currency || "USD");
    setSalaryAfterFreq(newV.contract_rate_after_frequency || employee.contract_rate_after_frequency || "Monthly");
    setRemark(movement?.remarks || employee.contract_remark || "");
  }, [open, movement, employee, setAttachmentFile, setStatusType, setEffectiveDate, setBu, setSite, setDivision, setDepartment, setPosition, setEmployeeType, setEmployeeLevel, setSupervisor, setHeadOfDepartment, setHeadOfDepartmentId, setSalaryType, setSalary, setRemark, setContractType, setContractStartDate, setContractEndDate, setSalaryAfterProbation, setSalaryAfterCurrency, setSalaryAfterFreq]);

  useEffect(() => {
    if (!open || fields.rateItemsLoading) return;
    const savedItems = movement?.new_values?.rate_items?.length
      ? movement.new_values.rate_items
      : employee.rate_items || [];
    setRateItems(mergeRateItemSettings(fields.rateItemSettings, savedItems));
  }, [open, movement, employee.rate_items, fields.rateItemSettings, fields.rateItemsLoading, setRateItems]);

  const supervisorOptions = useMemo(() => {
    return allEmployees.filter((e) => e.id !== employee.id);
  }, [allEmployees, employee.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.statusType) return setErrorMsg("Please select a status type.");
    setSaving(true);
    setErrorMsg(null);

    try {
      const updated = await saveMovementInfo(employee, movement, {
        title: fields.statusType,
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
        salary: fields.salary ? Number(fields.salary) : null,
        salaryFreq: "Monthly",
        contractType: fields.contractType,
        contractStartDate: fields.contractStartDate,
        contractEndDate: fields.contractEndDate,
        salaryAfter: fields.salaryAfterProbation !== "" ? Number(fields.salaryAfterProbation) : null,
        salaryAfterFreq: fields.salaryAfterFreq || "Monthly",
        rateItems: fields.rateItems,
        remarks: fields.remark,
        file: fields.attachmentFile,
      });
      toast(appUiText("Movement Updated"), appUiText("Movement and status change information saved successfully."), "success");
      onSaved(updated);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update movement info");
    } finally {
      setSaving(false);
    }
  };

  return {
    ...fields,
    saving,
    errorMsg,
    supervisorOptions,
    allBuOptions: masterData.allBuOptions,
    allDivisionOptions: masterData.allDivisionOptions,
    allDepartmentOptions: masterData.allDepartmentOptions,
    allPositionOptions: masterData.allPositionOptions,
    allEmployeeLevelOptions: masterData.allEmployeeLevelOptions,
    siteOptions: masterData.siteOptions,
    contractTypes: Array.from(new Set([...masterData.contractTypes, fields.contractType].filter(Boolean))),
    rawContractTypes: masterData.rawContractTypes || [],
    reloadBranches: masterData.reloadBranches,
    reloadSites: masterData.reloadWorkLocations,
    handleSubmit,
  };
}
