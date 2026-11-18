import { recordEmployeeMovement } from "@/features/employees-hr/status-changes/services/movementService";
import type { MovementFormData, MovementType } from "@/features/employees-hr/status-changes/types";
import { STATUS_TYPES, type BranchOption } from "./types";
import { getStoredChangeStatusTypes } from "@/features/employees-hr/status-changes/settings/useChangeStatusTypes";
import type { EmployeeRateItem } from "../../types";

interface SubmitParams {
  selectedEmployee: any;
  statusType: string;
  effectiveDate: string;
  bu?: string;
  site?: string;
  division?: string;
  department: string;
  position?: string;
  designation?: string;
  employeeType: string;
  employeeLevel: string;
  supervisor: string;
  supervisorId?: string | null;
  headOfDepartment?: string;
  headOfDepartmentId?: string;
  salaryType: string;
  salary: string;
  salaryCurrency?: string;
  salaryFreq?: string;
  contractType: string;
  contractStartDate?: string;
  contractEndDate?: string;
  salaryAfterProbation: string;
  salaryAfterCurrency?: string;
  salaryAfterFreq?: string;
  rateItems: EmployeeRateItem[];
  remark: string;
  attachmentFile: File | null;
  allBuOptions: BranchOption[];
  dbWorkLocations?: Array<{ id: string; name: string; branch_id: string | null }>;
  dirtyFields?: string[];
  user: any;
}

export function resolveMovementOption<T extends BranchOption>(value: string, options: T[], label: string): T | null {
  if (!value.trim()) return null;
  const byId = options.find((option) => option.id === value);
  if (byId) return byId;
  const matches = options.filter((option) => option.name.trim().toLowerCase() === value.trim().toLowerCase());
  if (matches.length !== 1) throw new Error(`Select an unambiguous ${label} from the available options.`);
  return matches[0];
}

export async function submitChangeStatus(params: SubmitParams) {
  const { selectedEmployee, statusType, allBuOptions, dbWorkLocations = [] } = params;
  const changed = (key: string) => params.dirtyFields === undefined || params.dirtyFields.includes(key);
  const value = <T,>(key: string, input: T): T | undefined => changed(key) ? input : undefined;
  const matchedSetting = getStoredChangeStatusTypes().find((s) => s.name === statusType);
  const matched = STATUS_TYPES.find((s) => s.label === statusType);
  const stLower = statusType.toLowerCase();
  const movementType: MovementType = matchedSetting?.change_contract
    ? "change_contract"
    : (stLower.includes("probation") && (stLower.includes("pass") || stLower.includes("confirm"))
        ? "pass_probation" : matched?.type || "transfer");

  const branch = changed("bu") ? resolveMovementOption(params.bu || "", allBuOptions, "business unit") : undefined;
  const branchId = branch === undefined ? selectedEmployee.branch_id : branch?.id ?? null;
  const location = changed("site") ? resolveMovementOption(params.site || "", dbWorkLocations.filter((w) => !branchId || w.branch_id === branchId), "site") : undefined;
  if (branch !== undefined && branchId !== selectedEmployee.branch_id && location === undefined && selectedEmployee.default_work_location_id) {
    throw new Error("Select or clear the site when changing business unit.");
  }
  if (changed("supervisor") && params.supervisor && !params.supervisorId) {
    throw new Error("Select the supervisor from the available employee options.");
  }
  const formData: MovementFormData = {
    employee_id: selectedEmployee.id,
    movement_type: movementType,
    title: statusType,
    effective_date: params.effectiveDate,
    remarks: params.remark,
    document_file: params.attachmentFile,
    bu_full_name: branch === undefined ? undefined : branch?.name ?? null,
    target_branch_id: branch === undefined ? undefined : branch?.id ?? null,
    site: location === undefined ? undefined : location?.name ?? null,
    target_work_location_id: location === undefined ? undefined : location?.id ?? null,
    division: value("division", params.division),
    department: value("department", params.department),
    position: value("position", params.position ?? params.designation),
    employee_type: value("employeeType", params.employeeType),
    employee_level: value("employeeLevel", params.employeeLevel),
    supervisor: value("supervisor", params.supervisor),
    target_reports_to: value("supervisor", params.supervisor ? params.supervisorId : null),
    head_of_department: value("headOfDepartment", params.headOfDepartment),
    head_of_department_id: value("headOfDepartmentId", params.headOfDepartmentId),
    salary: value("salary", params.salary === "" ? null : Number(params.salary)),
    salary_type: value("salaryType", params.salaryType),
    currency: value("salaryCurrency", params.salaryCurrency),
    salary_freq: value("salaryFreq", params.salaryFreq),
    contract_type: value("contractType", params.contractType),
    contract_start_date: value("contractStartDate", params.contractStartDate),
    contract_end_date: value("contractEndDate", params.contractEndDate),
    salary_after: value("salaryAfterProbation", params.salaryAfterProbation === "" ? null : Number(params.salaryAfterProbation)),
    salary_after_currency: value("salaryAfterCurrency", params.salaryAfterCurrency),
    salary_after_freq: value("salaryAfterFreq", params.salaryAfterFreq),
    rate_items: value("rateItems", params.rateItems),
    contract_remark: value("remark", params.remark),
  };
  // The start date is auto-prefilled when a new contract is chosen, not a joining-date update.
  if (changed("contractType") && params.contractType && formData.contract_start_date === undefined) {
    formData.contract_start_date = params.contractStartDate || params.effectiveDate;
  }
  return recordEmployeeMovement({ form: formData, employee: selectedEmployee });
}
