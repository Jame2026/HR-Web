import { uiText as appUiText } from "@/i18n/ui-text";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { employeeImportPayload } from "./employeeImportPayload";
import { validateImportedEmployees } from "./importValidation";
import type { ParsedEmployeeRow } from "./types";

interface CommitImportParams {
  validRows: ParsedEmployeeRow[];
  actorName: string;
  roleName: string;
  fileName?: string;
  onSuccess: () => void;
  onClose: () => void;
}

export async function commitEmployeeImport({
  validRows,
  actorName,
  roleName,
  fileName = "batch",
  onSuccess,
  onClose,
}: CommitImportParams) {
  if (validRows.length > 500) throw new Error("Import supports at most 500 new employees per batch.");
  // 1. Load existing work locations, branches, and employees for relations and duplicate checks
  const [dbBranches, dbSites, dbEmployees] = await Promise.all([
    api.get<any[]>("/reference/branches"),
    api.get<any[]>("/reference/work-locations"),
    api.get<any[]>("/employees/directory?limit=10000"),
  ]);

  const checked = validateImportedEmployees(validRows, dbEmployees || []);
  if (checked.some(row => !row.isValid)) throw new Error("Import conflicts detected. Review Employee ID, email and phone before importing.");
  const inserts = checked.map(row => employeeImportPayload(row, dbBranches || [], dbSites || [], dbEmployees || []));

  const inserted = await api.post<any[]>("/employees/import", { employees: inserts });

  await logActivity({
    module: "employees",
    action: "created",
    entityType: "employee",
    actorName,
    actorRole: roleName,
    description: `Imported ${inserts.length} employees from Excel file "${fileName}"`,
  });

  toast(
    appUiText("Import Completed"),
    appUiText("Successfully imported {{value0}} employees into the directory!", { value0: (inserted?.length || inserts.length) }),
    "success"
  );

  onSuccess();
  onClose();
}
