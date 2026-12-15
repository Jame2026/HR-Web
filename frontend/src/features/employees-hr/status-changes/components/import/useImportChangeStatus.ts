import { uiText as appUiText } from "@/i18n/ui-text";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import { recordEmployeeMovement } from "../../services/movementService";
import type { EmployeeMovement } from "../../types";
import type { ParsedMovementRow } from "./importChangeStatusParser";
import { matchImportEmployeeByName, type ImportEmployeeReference } from "./importEmployeeReferences";
import { currentImportRowNumbers } from "./importCurrentStatus";

interface UseImportChangeStatusParams {
  branches: { id: string; name: string }[];
  workLocations?: { id: string; name: string; branch_id?: string }[];
  employees?: ImportEmployeeReference[];
  movements?: EmployeeMovement[];
  onSuccess?: () => void;
  onClose: () => void;
}

const resolveDash = <T>(value: string, fallback: T): string | T => (value !== "—" ? value : fallback);

function findByNameOrId<T extends { id: string; name: string }>(items: T[], target: string): T | undefined {
  const lower = target.toLowerCase();
  return items.find((entry) => entry.name.toLowerCase() === lower || entry.id === target);
}

async function loadFreshEmployeesById(): Promise<Map<string, any>> {
  try {
    const freshEmployees = await api.get<any[]>("/employees/directory");
    return new Map(freshEmployees.map((e) => [e.id, e]));
  } catch {
    // Fall back to each row's own snapshot if the refresh fails.
    return new Map();
  }
}

function buildMovementFormPayload(
  item: ParsedMovementRow,
  emp: any,
  branches: { id: string; name: string }[],
  workLocations: { id: string; name: string; branch_id?: string }[],
  employees: ImportEmployeeReference[]
) {
  const matchedBranch = findByNameOrId(branches, item.bu);
  const matchedLoc = findByNameOrId(workLocations, item.site);
  const matchedSupervisor = matchImportEmployeeByName(item.supervisor, employees);
  const supervisorId = matchedSupervisor && matchedSupervisor.id !== emp.id ? matchedSupervisor.id : undefined;
  const headOfDepartmentId = matchImportEmployeeByName(item.headOfDepartment, employees)?.id;

  const effectiveSalary = item.salaryNum ?? emp.contract_rate ?? emp.basic_salary;
  const effectiveSalaryAfter = item.salaryAfterProbNum ?? emp.contract_rate_after;

  return {
    employee_id: emp.id,
    movement_type: item.movementType,
    title: item.statusType,
    effective_date: item.effectiveDate,
    remarks: item.remarks || `Recorded status change: ${item.statusType}`,
    bu: item.bu,
    bu_full_name: item.bu,
    site: item.site,
    target_branch_id: matchedBranch?.id || emp.branch_id,
    target_work_location_id: matchedLoc?.id || emp.default_work_location_id,
    target_reports_to: supervisorId,
    division: resolveDash(item.division, emp.division),
    department: item.department,
    target_department: item.department,
    designation: item.position,
    position: item.position,
    new_role: item.position,
    employee_type: resolveDash(item.employeeType, emp.employment_type || "Full Time"),
    employee_level: resolveDash(item.employeeLevel, emp.employee_level),
    contract_type: item.contractType,
    salary: effectiveSalary,
    new_salary: effectiveSalary,
    salary_after: effectiveSalaryAfter,
    supervisor: supervisorId ? item.supervisor : undefined,
    head_of_department: headOfDepartmentId ? item.headOfDepartment : undefined,
    head_of_department_id: headOfDepartmentId,
  };
}

function formatErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  if (typeof err === "number" || typeof err === "boolean") return String(err);
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    return err.message;
  }
  return "Unknown error";
}

function notifyImportOutcome(
  successCount: number,
  failCount: number,
  firstError: string,
  onSuccess?: () => void,
  onClose?: () => void
) {
  if (successCount > 0) {
    const failSuffix = failCount > 0 ? ` (${failCount} failed)` : "";
    const summary = appUiText("Successfully imported {{value0}} change status records.{{value1}}", {
      value0: successCount,
      value1: failSuffix,
    });
    toast(appUiText("Import Complete"), firstError ? `${summary} ${firstError}` : summary, "success");
    onSuccess?.();
    onClose?.();
    return;
  }

  const summary = appUiText("Failed to create change status records.");
  toast(appUiText("Import Failed"), firstError ? `${summary} ${firstError}` : summary, "error");
}

function groupRowsByEmployee(rows: ParsedMovementRow[]): ParsedMovementRow[][] {
  const groups = new Map<string, ParsedMovementRow[]>();
  for (const row of rows) {
    const id = row.matchedEmployee.id;
    const list = groups.get(id) ?? [];
    list.push(row);
    groups.set(id, list);
  }
  return Array.from(groups.values());
}

export function useImportChangeStatus({
  branches,
  workLocations = [],
  employees = [],
  movements = [],
  onSuccess,
  onClose,
}: UseImportChangeStatusParams) {
  const [isImporting, setIsImporting] = useState(false);

  const commitImport = async (parsedRows: ParsedMovementRow[]) => {
    const valid = parsedRows.filter((r) => r.isValid && r.matchedEmployee && !r.isDuplicate);
    if (valid.length === 0) {
      toast(appUiText("No Valid Records"), appUiText("Please fix errors or duplicate entries before importing."), "error");
      return;
    }

    const sorted = [...valid].sort(
      (a, b) => new Date(a.effectiveDate).getTime() - new Date(b.effectiveDate).getTime()
    );
    const currentRows = currentImportRowNumbers(sorted, movements);
    const freshById = await loadFreshEmployeesById();

    setIsImporting(true);
    let successCount = 0;
    let failCount = 0;
    let firstError = "";

    const runSingleRow = async (item: ParsedMovementRow) => {
      try {
        const emp = freshById.get(item.matchedEmployee.id) ?? item.matchedEmployee;
        await recordEmployeeMovement({
          form: buildMovementFormPayload(item, emp, branches, workLocations, employees),
          employee: emp,
          currentUser: { displayName: "HR Admin" },
          applyToEmployee: currentRows.has(item.rowNumber),
        });
        successCount++;
      } catch (err) {
        console.error("Error importing change status row:", item.rowNumber, err);
        firstError ||= formatErrorMessage(err);
        failCount++;
      }
    };

    await Promise.all(
      groupRowsByEmployee(sorted).map((employeeRows) =>
        employeeRows.reduce<Promise<void>>(
          (chain, item) => chain.then(() => runSingleRow(item)),
          Promise.resolve()
        )
      )
    );

    setIsImporting(false);
    notifyImportOutcome(successCount, failCount, firstError, onSuccess, onClose);
  };

  return { isImporting, commitImport };
}
