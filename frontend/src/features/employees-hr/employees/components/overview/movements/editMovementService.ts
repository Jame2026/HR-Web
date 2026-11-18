import { api } from "@/shared/lib/apiClient";
import { uploadFileToS3 } from "@/lib/s3-storage";
import type { Employee, EmployeeRateItem } from "../../../types";
import type { EmployeeMovement, MovementType } from "@/features/employees-hr/status-changes/types";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";
import { getStoredChangeStatusTypes } from "@/features/employees-hr/status-changes/settings/useChangeStatusTypes";
import { STATUS_TYPES } from "../../change-status/types";

export interface MovementEditPayload {
  title: string;
  effectiveDate: string;
  bu?: string;
  site: string;
  division?: string;
  department: string;
  position?: string;
  designation?: string;
  contractType?: string;
  contractStartDate?: string;
  contractEndDate?: string;
  employeeType: string;
  employeeLevel?: string;
  supervisor: string;
  headOfDepartment?: string;
  headOfDepartmentId?: string;
  salaryType?: string;
  salary: number | null;
  salaryFreq?: string;
  salaryAfter?: number | null;
  salaryAfterFreq?: string;
  rateItems?: EmployeeRateItem[];
  remarks: string;
  file?: File | null;
}

function inferMovementType(title: string): MovementType {
  if (getStoredChangeStatusTypes().find((item) => item.name === title)?.change_contract) return "change_contract";
  const configuredType = STATUS_TYPES.find((item) => item.label === title)?.type;
  if (configuredType) return configuredType;
  const t = title.toLowerCase();
  if (t.includes("promot")) return "promote";
  if (t.includes("transfer") || t.includes("branch") || t.includes("site")) return "transfer";
  if (t.includes("salary") || t.includes("wage") || t.includes("compensation")) return "salary_adjustment";
  if (t.includes("pass") || t.includes("probation")) return "pass_probation";
  if (t.includes("contract") || t.includes("renew") || t.includes("extend")) return "change_contract";
  if (t.includes("demot")) return "demote";
  return "transfer";
}

export async function saveMovementInfo(
  employee: Employee,
  movement: EmployeeMovement | null,
  payload: MovementEditPayload
): Promise<EmployeeMovement> {
  let docUrl = movement?.document_url || null;
  let docName = movement?.document_name || null;

  if (payload.file) {
    try {
      const s3Item = await uploadFileToS3(payload.file, `employees/${employee.id}/movements`);
      docUrl = s3Item.url;
      docName = payload.file.name;
    } catch (err) {
      console.warn("Could not upload file to AWS S3:", err);
    }
  }

  const newPos = payload.position || payload.designation || "";
  const newValues = {
    ...(movement?.new_values || {}),
    branch_name: payload.bu || movement?.new_values?.branch_name,
    bu: payload.bu || movement?.new_values?.bu,
    site: payload.site,
    division: payload.division || movement?.new_values?.division,
    department: payload.department,
    position: newPos,
    role: newPos,
    contract_type: payload.contractType || movement?.new_values?.contract_type,
    contract_start_date: payload.contractStartDate || movement?.new_values?.contract_start_date,
    contract_end_date: payload.contractEndDate || movement?.new_values?.contract_end_date,
    employment_type: payload.employeeType,
    employee_type: payload.employeeType,
    employee_level: payload.employeeLevel !== undefined ? payload.employeeLevel : movement?.new_values?.employee_level,
    supervisor: payload.supervisor,
    head_of_department: payload.headOfDepartment || movement?.new_values?.head_of_department,
    head_of_department_id: payload.headOfDepartmentId || movement?.new_values?.head_of_department_id,
    salary_type: payload.salaryType || movement?.new_values?.salary_type || "Gross",
    new_salary: payload.salary,
    basic_salary: payload.salary,
    contract_rate_frequency: payload.salaryFreq || "Monthly",
    salary_after_contract: payload.salaryAfter,
    salary_after_probation: payload.salaryAfter,
    contract_rate_after_frequency: payload.salaryAfterFreq || "Monthly",
    rate_items: payload.rateItems ?? movement?.new_values?.rate_items ?? employee.rate_items ?? [],
  };

  const isUuid = Boolean(movement?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(movement.id));
  const movementPayload = {
    movement_type: movement?.title === payload.title ? movement.movement_type : inferMovementType(payload.title),
    title: payload.title,
    effective_date: payload.effectiveDate,
    new_values: newValues,
    remarks: payload.remarks,
    document_url: docUrl,
    document_name: docName,
  };
  const saved = isUuid && movement?.id
    ? await api.put<EmployeeMovement>(`/hr/movements/${encodeURIComponent(movement.id)}`, movementPayload)
    : await api.post<EmployeeMovement>("/hr/movements", {
        ...movementPayload,
        employee_id: employee.id,
        previous_values: movement?.previous_values || {},
      });

  const movementRecord: EmployeeMovement = {
    ...saved,
    id: saved.id,
    employee_id: employee.id,
    document_url: docUrl,
    document_name: docName,
    created_at: saved.created_at || movement?.created_at || new Date().toISOString(),
  };

  const empUpdatePayload: any = {
      site: payload.site || undefined,
      department: payload.department || undefined,
      role: newPos || undefined,
      position: newPos || undefined,
      employment_type: payload.employeeType || undefined,
      employee_level: payload.employeeLevel !== undefined ? payload.employeeLevel : undefined,
      line_manager: payload.supervisor || undefined,
      contract_remark: payload.remarks || undefined,
    };
    if (payload.rateItems) empUpdatePayload.rate_items = payload.rateItems;
    if (payload.contractType) empUpdatePayload.contract_type = payload.contractType;
    if (payload.contractStartDate) empUpdatePayload.contract_effective_date = payload.contractStartDate;
    if (payload.contractEndDate) empUpdatePayload.contract_end_date = payload.contractEndDate;
    if (payload.headOfDepartment) empUpdatePayload.head_of_department = payload.headOfDepartment;
    if (payload.headOfDepartmentId) empUpdatePayload.head_of_department_id = payload.headOfDepartmentId;
    if (payload.salaryAfter != null) empUpdatePayload.contract_rate_after = payload.salaryAfter;
    if (payload.division) empUpdatePayload.division = payload.division;
    if (payload.bu) {
      empUpdatePayload.bu_full_name = payload.bu;
    }
    if (payload.salary !== null && payload.salary !== undefined) {
      empUpdatePayload.basic_salary = payload.salary;
      empUpdatePayload.contract_rate = payload.salary;
    }
    if (payload.salaryType) {
      empUpdatePayload.contract_rate_type = payload.salaryType;
    }
    if (payload.salaryFreq) empUpdatePayload.contract_rate_frequency = payload.salaryFreq;
    if (payload.salaryAfterFreq) empUpdatePayload.contract_rate_after_frequency = payload.salaryAfterFreq;
    const employeeUpdate = await updateEmployee(employee.id, empUpdatePayload);
    if (employeeUpdate.error) {
      throw new Error(`Movement saved, but employee profile could not be updated: ${employeeUpdate.error.message}`);
    }

  return movementRecord;
}

export async function applyNewMovement(
  employee: Employee,
  payload: MovementEditPayload
): Promise<EmployeeMovement> {
  const prevValues = {
    site: employee.site || employee.code_bu || "",
    department: employee.department || "",
    role: employee.role || employee.position || "",
    contract_type: employee.contract_type || "",
    contract_start_date: employee.contract_effective_date || employee.join_date || "",
    contract_end_date: employee.contract_end_date || "",
    employment_type: employee.employment_type || "FULL-TIME",
    employee_level: (employee as any).employee_level || (employee as any).level || "",
    supervisor: employee.line_manager || "",
    salary: employee.basic_salary || employee.contract_rate || null,
    contract_rate_frequency: employee.contract_rate_frequency || "Monthly",
  };

  const newMovement = await saveMovementInfo(
    employee,
    {
      id: `mov-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      employee_id: employee.id,
      movement_type: inferMovementType(payload.title),
      title: payload.title,
      effective_date: payload.effectiveDate,
      previous_values: prevValues,
      new_values: {},
      remarks: payload.remarks,
      created_at: new Date().toISOString(),
    },
    payload
  );

  window.dispatchEvent(new CustomEvent("employee-movement-created", { detail: newMovement }));
  return newMovement;
}
