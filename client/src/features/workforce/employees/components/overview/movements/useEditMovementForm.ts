import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { Employee } from "../../../types";
import type { EmployeeMovement } from "@/features/workforce/movements/types";
import { saveMovementInfo } from "./editMovementService";
import { toast } from "@/components/Toast";
import { useChangeStatusMasterData } from "../../change-status/useChangeStatusMasterData";
import { useChangeStatusFields } from "../../change-status/useChangeStatusFields";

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
  const fields = useChangeStatusFields();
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
    setSalaryType,
    setSalary,
    setRemark,
  } = fields;
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [allEmployees, setAllEmployees] = useState<any[]>([]);

  const reloadEmployees = useCallback(() => {
    supabase
      .from("employees")
      .select("id, first_name, last_name, role, department, avatar_url, employee_level, level")
      .is("deleted_at", null)
      .order("first_name")
      .then(({ data }) => {
        if (data) setAllEmployees(data);
      });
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
    setSalaryType(newV.salary_type || (employee as any).contract_rate_type || "Gross");

    const rawSal =
      newV.new_salary != null ? String(newV.new_salary) :
      newV.basic_salary != null ? String(newV.basic_salary) :
      employee.basic_salary != null ? String(employee.basic_salary) :
      employee.contract_rate != null ? String(employee.contract_rate) : "";
    setSalary(rawSal);
    setRemark(movement?.remarks || employee.contract_remark || "");
  }, [open, movement, employee, setAttachmentFile, setStatusType, setEffectiveDate, setBu, setSite, setDivision, setDepartment, setPosition, setEmployeeType, setEmployeeLevel, setSupervisor, setSalaryType, setSalary, setRemark]);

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
        salaryType: fields.salaryType,
        salary: fields.salary ? Number(fields.salary) : null,
        salaryFreq: "Monthly",
        remarks: fields.remark,
        file: fields.attachmentFile,
      });
      toast("Movement Updated", "Movement and status change information saved successfully.", "success");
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
    reloadBranches: masterData.reloadBranches,
    reloadSites: masterData.reloadWorkLocations,
    handleSubmit,
  };
}
