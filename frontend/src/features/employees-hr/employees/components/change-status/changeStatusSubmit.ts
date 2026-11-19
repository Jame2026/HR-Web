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
  headOfDepartment?: string;
  headOfDepartmentId?: string;
  salaryType: string;
  salary: string;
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
  user: any;
}

export async function submitChangeStatus({
  selectedEmployee,
  statusType,
  effectiveDate,
  bu,
  site,
  division,
  department,
  position,
  designation,
  employeeType,
  employeeLevel,
  supervisor,
  headOfDepartment,
  headOfDepartmentId,
  salaryType,
  salary,
  contractType,
  contractStartDate,
  contractEndDate,
  salaryAfterProbation,
  salaryAfterFreq,
  rateItems,
  remark,
  attachmentFile,
  allBuOptions,
  dbWorkLocations = [],
  user,
}: SubmitParams) {
  const storedTypes = getStoredChangeStatusTypes();
  const matchedSetting = storedTypes.find((s) => s.name === statusType);
  const matched = STATUS_TYPES.find((s) => s.label === statusType);
  const stLower = statusType.toLowerCase();
  const movementType: MovementType = matchedSetting?.change_contract
    ? "change_contract"
    : (stLower.includes("probation") && (stLower.includes("pass") || stLower.includes("confirm"))
        ? "pass_probation"
        : matched?.type || "transfer");

  const buQuery = (bu || site || "").toLowerCase();
  const matchedBranch = allBuOptions.find((b) => b.name.toLowerCase() === buQuery || b.id === buQuery);
  const siteQuery = (site || "").trim().toLowerCase();
  const matchedLocation = dbWorkLocations.find(
    (w) => w.name.trim().toLowerCase() === siteQuery || w.id === site
  );
  const resolvedPosition = position || designation || "";

  const formData: MovementFormData = {
    employee_id: selectedEmployee.id,
    movement_type: movementType,
    title: statusType,
    effective_date: effectiveDate,
    remarks: remark,
    document_file: attachmentFile,
    bu: bu || matchedBranch?.name || undefined,
    bu_full_name: bu || matchedBranch?.name || undefined,
    site: matchedLocation?.name || site || undefined,
    target_branch_id: matchedBranch?.id || selectedEmployee.branch_id,
    target_work_location_id: matchedLocation?.id || selectedEmployee.default_work_location_id,
    division: division || undefined,
    department: department,
    target_department: department,
    designation: resolvedPosition,
    position: resolvedPosition,
    new_role: resolvedPosition,
    contract_type: contractType || undefined,
    contract_start_date: contractStartDate || effectiveDate || undefined,
    contract_end_date: contractEndDate || undefined,
    salary_after: salaryAfterProbation !== "" ? Number(salaryAfterProbation) : undefined,
    salary_after_freq: salaryAfterFreq || "Monthly",
    rate_items: rateItems,
    employee_type: employeeType,
    employee_level: employeeLevel || undefined,
    supervisor: supervisor || undefined,
    head_of_department: headOfDepartment || undefined,
    head_of_department_id: headOfDepartmentId || undefined,
    salary: salary ? parseFloat(salary) : undefined,
    new_salary: salary ? parseFloat(salary) : undefined,
    salary_type: salaryType,
    contract_rate_type: salaryType,
  };

  const savedMovement = await recordEmployeeMovement({
    form: formData,
    employee: selectedEmployee,
    currentUser: { id: user?.id, email: user?.email, displayName: user?.user_metadata?.full_name },
  });
  return savedMovement;
}
