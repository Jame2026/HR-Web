import { uiText as appUiText } from "@/i18n/ui-text";
import { useState } from "react";
import { toast } from "@/components/Toast";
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

    setIsImporting(true);
    let successCount = 0;
    let failCount = 0;
    let firstError = "";

    for (const item of sorted) {
      try {
        const emp = item.matchedEmployee;
        const matchedBranch = branches.find((b) => b.name.toLowerCase() === item.bu.toLowerCase() || b.id === item.bu);
        const matchedLoc = workLocations.find((w) => w.name.toLowerCase() === item.site.toLowerCase() || w.id === item.site);
        const matchedSupervisor = matchImportEmployeeByName(item.supervisor, employees);
        const supervisorId = matchedSupervisor && matchedSupervisor.id !== emp.id ? matchedSupervisor.id : undefined;
        const matchedHead = matchImportEmployeeByName(item.headOfDepartment, employees);
        const headOfDepartmentId = matchedHead?.id;

        const effectiveSalary = item.salaryNum ?? emp.contract_rate ?? emp.basic_salary;
        const effectiveSalaryAfter = item.salaryAfterProbNum ?? emp.contract_rate_after;

        await recordEmployeeMovement({
          form: {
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
            division: item.division !== "—" ? item.division : emp.division,
            department: item.department,
            target_department: item.department,
            designation: item.position,
            position: item.position,
            new_role: item.position,
            employee_type: item.employeeType !== "—" ? item.employeeType : (emp.employment_type || "Full Time"),
            employee_level: item.employeeLevel !== "—" ? item.employeeLevel : emp.employee_level,
            contract_type: item.contractType,
            salary: effectiveSalary,
            new_salary: effectiveSalary,
            salary_after: effectiveSalaryAfter,
            supervisor: supervisorId ? item.supervisor : undefined,
            head_of_department: headOfDepartmentId ? item.headOfDepartment : undefined,
            head_of_department_id: headOfDepartmentId,
          },
          employee: emp,
          currentUser: { displayName: "HR Admin" },
          applyToEmployee: currentRows.has(item.rowNumber),
        });
        successCount++;
      } catch (err) {
        console.error("Error importing change status row:", item.rowNumber, err);
        firstError ||= err instanceof Error ? err.message : String(err);
        failCount++;
      }
    }

    setIsImporting(false);
    if (successCount > 0) {
      const summary = appUiText("Successfully imported {{value0}} change status records.{{value1}}", { value0: (successCount), value1: (failCount > 0 ? ` (${failCount} failed)` : "") });
      toast(appUiText("Import Complete"), firstError ? `${summary} ${firstError}` : summary, "success");
      onSuccess?.();
      onClose();
    } else {
      const summary = appUiText("Failed to create change status records.");
      toast(appUiText("Import Failed"), firstError ? `${summary} ${firstError}` : summary, "error");
    }
  };

  return { isImporting, commitImport };
}
