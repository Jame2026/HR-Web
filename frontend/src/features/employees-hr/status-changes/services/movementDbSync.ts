import type { EmployeeMovement } from "../types";
import { api } from "@/shared/lib/apiClient";
import { canonicalMovementValues, type MovementEmployeeInput } from "./movementPayloadBuilder";

export type MovementCreateRequest = Pick<EmployeeMovement,
  "employee_id" | "movement_type" | "title" | "effective_date" | "previous_values" | "new_values"
  | "remarks" | "document_url" | "document_name" | "branch_id"> & {
  employee_changes?: Record<string, unknown>;
};

export function notifyMovementSaved(saved: EmployeeMovement): EmployeeMovement {
  if (!saved?.id) throw new Error("The server did not return the saved movement. Reload before retrying.");
  window.dispatchEvent(new CustomEvent("employee-movement-created", { detail: saved }));
  return saved;
}

export function movementSaveMessage(saved: EmployeeMovement): string {
  if (saved.application_status === "pending") return "Movement scheduled. Employee details will change on the effective date.";
  if (saved.application_status === "applied") return "Movement applied. Employee details updated.";
  if (saved.application_status === "blocked") return `Movement blocked: ${saved.application_error || "Review the movement before applying it."}`;
  return "Movement history saved only. No employee details were repaired or changed.";
}

// Explicit projection prevents actor identity and internal application metadata from reaching the server.
export function buildMovementCreateBody(request: MovementCreateRequest): Record<string, unknown> {
  return {
    employee_id: request.employee_id,
    movement_type: request.movement_type,
    title: request.title,
    effective_date: request.effective_date,
    previous_values: request.previous_values,
    new_values: request.new_values,
    remarks: request.remarks ?? null,
    document_url: request.document_url ?? null,
    document_name: request.document_name ?? null,
    branch_id: request.branch_id ?? null,
    ...(request.title.trim().toLowerCase() !== "join" ? { employee_changes: request.employee_changes ?? {} } : {}),
  };
}

export async function persistMovementRecord(request: MovementCreateRequest): Promise<EmployeeMovement> {
  const saved = await api.post<EmployeeMovement>("/hr/movements", buildMovementCreateBody(request));
  return notifyMovementSaved(saved);
}

export interface BulkRowResult {
  rowNumber: number;
  ok: boolean;
  message?: string;
  details?: any;
}

export interface BulkRowRequest {
  rowNumber: number;
  request: MovementCreateRequest;
}

/** Runs the same checks `persistMovementRecord` would, for every row, without saving anything. */
export async function validateMovementRecordsBulk(rows: BulkRowRequest[]): Promise<BulkRowResult[]> {
  if (rows.length === 0) return [];
  const body = rows.map(({ rowNumber, request }) => ({ rowNumber, ...buildMovementCreateBody(request) }));
  const { results } = await api.post<{ results: BulkRowResult[] }>("/hr/movements/validate", body);
  return results;
}

/** Creates every row in one transaction: all of them land, or (on the first rejected row) none do. */
export async function persistMovementRecordsBulk(rows: BulkRowRequest[]): Promise<{ count: number; movements: EmployeeMovement[] }> {
  const body = rows.map(({ rowNumber, request }) => ({ rowNumber, ...buildMovementCreateBody(request) }));
  const saved = await api.post<{ count: number; movements: EmployeeMovement[] }>("/hr/movements/bulk", body);
  saved.movements.forEach((movement) => window.dispatchEvent(new CustomEvent("employee-movement-created", { detail: movement })));
  return saved;
}

export async function recordInitialJoiningMovement(
  employee: MovementEmployeeInput,
  _actorName: string = "HR Admin"
): Promise<EmployeeMovement> {
  const joinDate = employee.join_date || employee.start_date;
  if (!joinDate) throw new Error("Cannot record Join history without a known joining date.");
  // Snapshot only known values from the new employee. No guessed pay, contract, dates, or labels.
  // The joining date is not a movement-tracked column, so it must be added explicitly; otherwise
  // the Join history would be stored with an empty snapshot.
  const values = canonicalMovementValues(employee);
  return persistMovementRecord({
    employee_id: employee.id,
    movement_type: "change_contract",
    title: "Join",
    effective_date: joinDate,
    branch_id: employee.branch_id,
    previous_values: {},
    new_values: { join_date: joinDate, ...values },
    remarks: employee.contract_remark,
  });
}
