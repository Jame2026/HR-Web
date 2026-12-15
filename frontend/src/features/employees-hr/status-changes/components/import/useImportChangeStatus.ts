import { uiText as appUiText } from "@/i18n/ui-text";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { api, ApiClientError } from "@/shared/lib/apiClient";
import { buildMovementCreateRequest, persistMovementRecordsBulk, type BulkRowRequest } from "../../services/movementService";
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

export async function loadFreshEmployeesById(): Promise<Map<string, any>> {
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
    // Send the matched location's own canonical name (never the raw sheet/fallback text) so the
    // server never has to re-resolve a site name it didn't already confirm against an id.
    site: matchedLoc?.name ?? item.site,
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

export interface ImportRowBuildContext {
  branches: { id: string; name: string }[];
  workLocations?: { id: string; name: string; branch_id?: string }[];
  employees?: ImportEmployeeReference[];
  movements?: EmployeeMovement[];
  freshById?: Map<string, any>;
}

/** Builds the exact bulk-row payloads commitImport would send, reusable by the Review step's validate pass. */
export function buildImportBulkRows(rows: ParsedMovementRow[], context: ImportRowBuildContext): BulkRowRequest[] {
  const { branches, workLocations = [], employees = [], movements = [], freshById = new Map() } = context;
  const currentRows = currentImportRowNumbers(rows, movements);
  return rows.map((item) => {
    const emp = freshById.get(item.matchedEmployee.id) ?? item.matchedEmployee;
    return {
      rowNumber: item.rowNumber,
      request: buildMovementCreateRequest({
        form: buildMovementFormPayload(item, emp, branches, workLocations, employees),
        employee: emp,
        applyToEmployee: currentRows.has(item.rowNumber),
      }),
    };
  });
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
  if (successCount > 0 && failCount === 0) {
    const summary = appUiText("Successfully imported {{value0}} change status records.", { value0: successCount });
    toast(appUiText("Import Complete"), summary, "success");
    onSuccess?.();
    onClose?.();
    return;
  }

  if (successCount > 0) {
    const summary = appUiText("Imported {{value0}} record(s); {{value1}} row(s) failed and are marked below.", {
      value0: successCount,
      value1: failCount,
    });
    toast(appUiText("Import Partially Complete"), summary, "warning");
    // Some rows did land: refresh the parent's data, but keep the modal open so the user can
    // see and retry the rows that failed instead of losing that context.
    onSuccess?.();
    return;
  }

  const summary = appUiText("Failed to create change status records.");
  toast(appUiText("Import Failed"), firstError ? `${summary} ${firstError}` : summary, "error");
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
  const [failedRows, setFailedRows] = useState<Map<number, string>>(new Map());

  const commitImport = async (parsedRows: ParsedMovementRow[]) => {
    const valid = parsedRows.filter((r) => r.isValid && r.matchedEmployee && !r.isDuplicate);
    if (valid.length === 0) {
      toast(appUiText("No Valid Records"), appUiText("Please fix errors or duplicate entries before importing."), "error");
      return;
    }

    const sorted = [...valid].sort(
      (a, b) => new Date(a.effectiveDate).getTime() - new Date(b.effectiveDate).getTime()
    );
    const freshById = await loadFreshEmployeesById();

    setIsImporting(true);
    setFailedRows(new Map());

    let remaining = sorted;
    let successCount = 0;
    let lastError = "";
    const failed = new Map<number, string>();

    // Each bulk call is all-or-nothing (one request, one transaction). On a rejected row, drop
    // just that row and retry the rest, instead of losing the whole batch or stopping outright.
    while (remaining.length > 0) {
      const rows = buildImportBulkRows(remaining, { branches, workLocations, employees, movements, freshById });
      try {
        const result = await persistMovementRecordsBulk(rows);
        successCount += result.count;
        remaining = [];
      } catch (err) {
        const message = formatErrorMessage(err);
        lastError ||= message;
        const rowNumber = err instanceof ApiClientError ? (err.details?.rowNumber as number | undefined) : undefined;
        if (rowNumber == null || !remaining.some((item) => item.rowNumber === rowNumber)) {
          // Can't tell which row caused it: mark the whole remaining batch failed rather than loop forever.
          remaining.forEach((item) => failed.set(item.rowNumber, message));
          remaining = [];
          break;
        }
        failed.set(rowNumber, message);
        remaining = remaining.filter((item) => item.rowNumber !== rowNumber);
      }
    }

    setIsImporting(false);
    setFailedRows(failed);
    notifyImportOutcome(successCount, failed.size, lastError, onSuccess, onClose);
  };

  return { isImporting, commitImport, failedRows };
}
