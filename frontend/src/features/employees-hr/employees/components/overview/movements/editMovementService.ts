import { api } from "@/shared/lib/apiClient";
import { uploadFileToS3 } from "@/lib/s3-storage";
import type { Employee, EmployeeRateItem } from "../../../types";
import type { EmployeeMovement, MovementFormData, MovementType } from "@/features/employees-hr/status-changes/types";
import { buildMovementChanges, canonicalMovementValues, sameMovementValue } from "@/features/employees-hr/status-changes/services/movementPayloadBuilder";
import { notifyMovementSaved, persistMovementRecord } from "@/features/employees-hr/status-changes/services/movementDbSync";
import { getStoredChangeStatusTypes } from "@/features/employees-hr/status-changes/settings/useChangeStatusTypes";
import { STATUS_TYPES } from "../../change-status/types";

export interface MovementEditPayload {
  title: string;
  effectiveDate: string;
  bu?: string;
  branchId?: string | null;
  site: string;
  workLocationId?: string | null;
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
  supervisorId?: string | null;
  headOfDepartment?: string;
  headOfDepartmentId?: string;
  salaryType?: string;
  salary: number | null;
  salaryCurrency?: string;
  salaryFreq?: string;
  salaryAfter?: number | null;
  salaryAfterCurrency?: string;
  salaryAfterFreq?: string;
  rateItems?: EmployeeRateItem[];
  remarks: string;
  file?: File | null;
  dirtyFields?: string[];
}

function inferMovementType(title: string): MovementType {
  if (getStoredChangeStatusTypes().find((item) => item.name === title)?.change_contract) return "change_contract";
  const configuredType = STATUS_TYPES.find((item) => item.label === title)?.type;
  if (configuredType) return configuredType;
  const t = title.toLowerCase();
  if (t.includes("promot")) return "promote";
  if (t.includes("transfer") || t.includes("branch") || t.includes("site")) return "transfer";
  if (t.includes("salary") || t.includes("wage") || t.includes("compensation")) return "salary_adjustment";
  if (t.includes("pass")) return "pass_probation";
  if (t.includes("probation")) return "probation";
  if (t.includes("contract") || t.includes("renew") || t.includes("extend")) return "change_contract";
  if (t.includes("demot")) return "demote";
  return "transfer";
}

export function movementEditBaseline(employee: Employee, movement: EmployeeMovement | null): MovementEditPayload {
  const values = { ...employee, ...canonicalMovementValues(movement?.new_values || {}) };
  const text = (key: string) => String((values as Record<string, unknown>)[key] ?? "");
  const number = (key: string) => (values as Record<string, unknown>)[key] == null ? null : Number((values as Record<string, unknown>)[key]);
  return {
    title: movement?.title || "Promotion",
    effectiveDate: movement?.effective_date?.split("T")[0] || new Date().toISOString().split("T")[0],
    bu: text("bu_full_name") || employee.branches?.name || "",
    branchId: values.branch_id ?? null,
    site: text("site"), workLocationId: values.default_work_location_id ?? null,
    division: text("division"), department: text("department"),
    position: text("position") || text("role"), designation: text("position") || text("role"),
    employeeType: text("employment_type"), employeeLevel: text("employee_level"),
    supervisor: text("line_manager"), supervisorId: values.reports_to ?? null,
    headOfDepartment: text("head_of_department"), headOfDepartmentId: text("head_of_department_id"),
    contractType: text("contract_type"),
    contractStartDate: text("contract_effective_date").split("T")[0],
    contractEndDate: text("contract_end_date").split("T")[0],
    salaryType: text("payroll_structure"), salary: number("basic_salary") ?? number("contract_rate"),
    salaryCurrency: text("contract_rate_currency"), salaryFreq: text("contract_rate_frequency"),
    salaryAfter: number("contract_rate_after"), salaryAfterCurrency: text("contract_rate_after_currency"),
    salaryAfterFreq: text("contract_rate_after_frequency"), rateItems: values.rate_items ?? [],
    remarks: movement ? movement.remarks ?? "" : "",
  };
}

export async function saveMovementInfo(employee: Employee, movement: EmployeeMovement | null, payload: MovementEditPayload): Promise<EmployeeMovement> {
  if (movement && (!/^[0-9a-f-]{36}$/i.test(movement.id) || !movement.updated_at)) {
    throw new Error("Reload this movement before editing. A saved movement version is required.");
  }
  const baseline = movementEditBaseline(employee, movement);
  const changed = (key: keyof MovementEditPayload) => payload[key] !== undefined &&
    (payload.dirtyFields ? payload.dirtyFields.includes(key) : !sameMovementValue(payload[key], baseline[key]));
  const value = <K extends keyof MovementEditPayload>(key: K): MovementEditPayload[K] | undefined => changed(key) ? payload[key] : undefined;
  const managed = !movement || movement.application_status != null;
  const isJoinEdit = payload.title.trim().toLowerCase() === "join" || movement?.title.trim().toLowerCase() === "join";
  const historyOnly = !managed || isJoinEdit;
  // Join corrections are always sent: the server applies them to the employee row only while the
  // employee has no change status, and keeps them history-only afterwards.

  // IDs come from selected reference options. Free-text labels must never guess an employee/site/BU.
  if (!historyOnly) {
    if (changed("bu") && payload.bu && !payload.branchId) throw new Error("Select a business unit from the available options.");
    if (changed("site") && payload.site && !payload.workLocationId) throw new Error("Select a site from the available options.");
    if (changed("supervisor") && payload.supervisor && !payload.supervisorId) throw new Error("Select the supervisor from the available employee options.");
  }
  const movementType = movement?.title === payload.title ? movement.movement_type : inferMovementType(payload.title);
  const form: MovementFormData = {
    employee_id: employee.id,
    // Unchanged status types in an edit must not reapply their implicit status delta.
    movement_type: !movement || changed("title") ? movementType : "transfer",
    title: payload.title, effective_date: payload.effectiveDate, remarks: payload.remarks,
    bu_full_name: value("bu"), target_branch_id: changed("bu") ? payload.bu ? payload.branchId : null : undefined,
    site: value("site"), target_work_location_id: changed("site") ? payload.site ? payload.workLocationId : null : undefined,
    division: value("division"), department: value("department"),
    position: value("position") ?? value("designation"),
    employee_type: value("employeeType"), employee_level: value("employeeLevel"),
    supervisor: value("supervisor"), target_reports_to: changed("supervisor") ? payload.supervisor ? payload.supervisorId : null : undefined,
    head_of_department: value("headOfDepartment"), head_of_department_id: value("headOfDepartmentId"),
    contract_type: value("contractType"), contract_start_date: value("contractStartDate"), contract_end_date: value("contractEndDate"),
    salary_type: value("salaryType"), salary: value("salary"), currency: value("salaryCurrency"), salary_freq: value("salaryFreq"),
    salary_after: value("salaryAfter"), salary_after_currency: value("salaryAfterCurrency"), salary_after_freq: value("salaryAfterFreq"),
    rate_items: value("rateItems"), contract_remark: value("remarks"),
  };
  const before = { ...employee, ...canonicalMovementValues(movement?.new_values || {}) };
  const changes = buildMovementChanges(form, before);
  let documentUrl = movement?.document_url ?? null;
  let documentName = movement?.document_name ?? null;
  if (payload.file) {
    const uploaded = await uploadFileToS3(payload.file, { purpose: "employee-profile", ownerId: employee.id });
    documentUrl = uploaded.url;
    documentName = payload.file.name;
  }
  const request = {
    movement_type: movementType, title: payload.title, effective_date: payload.effectiveDate,
    previous_values: movement?.previous_values || changes.prev,
    new_values: { ...movement?.new_values, ...changes.next },
    remarks: payload.remarks, document_url: documentUrl, document_name: documentName,
    branch_id: changed("bu") ? payload.branchId ?? null : movement?.branch_id ?? employee.branch_id,
    ...(!historyOnly || isJoinEdit ? { employee_changes: changes.employeeUpdates } : {}),
  };
  if (movement) {
    return notifyMovementSaved(await api.put<EmployeeMovement>(`/hr/movements/${encodeURIComponent(movement.id)}`, {
      ...request, expected_updated_at: movement.updated_at,
    }));
  }
  return persistMovementRecord({
    ...request, employee_id: employee.id,
  });
}

export async function applyNewMovement(employee: Employee, payload: MovementEditPayload): Promise<EmployeeMovement> {
  return saveMovementInfo(employee, null, payload);
}
