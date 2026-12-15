import { uploadFileToS3 } from "@/lib/s3-storage";
import type { EmployeeMovement, MovementFormData } from "../types";
import {
  getStoredLocalMovements,
  saveLocalMovement,
  deleteLocalMovement,
  deleteLocalMovements,
} from "./movementStorage";
import { buildMovementChanges, type MovementEmployeeInput } from "./movementPayloadBuilder";
import { persistMovementRecord, recordInitialJoiningMovement, type MovementCreateRequest } from "./movementDbSync";
export { movementSaveMessage, validateMovementRecordsBulk, persistMovementRecordsBulk, type BulkRowRequest, type BulkRowResult } from "./movementDbSync";
import { recordTable } from "@/shared/api/recordTable";
import { asResult } from "@/shared/api/recordLookups";
import { api, ApiClientError } from "@/shared/lib/apiClient";

export { getStoredLocalMovements, saveLocalMovement, deleteLocalMovement, deleteLocalMovements, recordInitialJoiningMovement };

export async function fetchAllMovements(): Promise<EmployeeMovement[]> {
  try {
    const { data: movData, error: movErr } = await recordTable("employee_movements")
      .select("*, employees(*, branches(name), work_locations:default_work_location_id(id, name))")
      .is("deleted_at", null)
      .order("effective_date", { ascending: false });

    if (!movErr && movData && movData.length > 0) {
      return movData as EmployeeMovement[];
    }

    // Fallback if employee_movements table is empty or legacy records exist in audit_logs
    // Read-only: legacy entries in audit_logs are visible to 'employees' holders and can no longer be deleted.
    const { data: auditData, error: auditErr } = await asResult(api.get<any[]>("/hr/movements/legacy"));

    if (!auditErr && auditData && auditData.length > 0) {
      const employeeIds = Array.from(new Set(auditData.map((a) => a.entity_id).filter(Boolean)));
      const empMap = new Map<string, any>();

      if (employeeIds.length > 0) {
        // Projected directory: basic fields unless the caller may manage the employee.
        const emps = (await api.get<any[]>("/employees/directory").catch(() => [] as any[])).filter((e) => employeeIds.includes(e.id));
        emps?.forEach((e) => {
          empMap.set(e.id, {
            ...e,
            branches: Array.isArray(e.branches) ? e.branches[0] : e.branches || null,
            work_locations: Array.isArray(e.work_locations) ? e.work_locations[0] : e.work_locations || null,
          });
        });
      }

      return auditData.map((a) => {
        const meta = a.metadata || {};
        const emp = a.entity_id ? empMap.get(a.entity_id) : null;
        return {
          id: a.id,
          employee_id: a.entity_id || meta.employee_id || "",
          movement_type: meta.movement_type || "promote",
          title: meta.title || a.description || "Personnel Movement",
          effective_date: meta.effective_date || a.created_at?.split("T")[0] || new Date().toISOString().split("T")[0],
          previous_values: meta.previous_values || {},
          new_values: meta.new_values || {},
          remarks: meta.remarks || a.description || "",
          document_url: meta.document_url || null,
          document_name: meta.document_name || null,
          branch_id: a.branch_id || meta.branch_id || null,
          created_by: a.actor_name || null,
          created_by_name: a.actor_name || "HR Admin",
          created_at: a.created_at,
          employees: emp || meta.employee_snapshot || null,
        };
      });
    }

    return [];
  } catch (err) {
    console.warn("fetchMovements dynamic fallback:", err);
    return [];
  }
}

export async function fetchMovementsByEmployeeId(employeeId: string): Promise<EmployeeMovement[]> {
  const all = await fetchAllMovements();
  return all.filter((m) => m.employee_id === employeeId || m.employees?.id === employeeId);
}

export interface LatestContractInfo {
  contractType: string;
  startDate: string;
  endDate: string;
  movementId: string | null;
}

/** Current contract comes from the authoritative employee row, never movement history. */
export async function fetchLatestContractForEmployee(employeeId: string): Promise<LatestContractInfo | null> {
  const employee = await api.get<MovementEmployeeInput>(`/employees/${encodeURIComponent(employeeId)}`);
  return {
    contractType: employee.contract_type || "",
    startDate: employee.contract_effective_date?.split("T")[0] || "",
    endDate: employee.contract_end_date?.split("T")[0] || "",
    movementId: null,
  };
}

export class MovementDeletionError extends Error {
  readonly failedIds: string[];

  constructor(message: string, failedIds: string[]) {
    super(message);
    this.name = 'MovementDeletionError';
    this.failedIds = failedIds;
  }
}

export async function deleteMovement(id: string): Promise<boolean> {
  await deleteMovements([id]);
  return true;
}

export async function deleteMovements(ids: string[]): Promise<boolean> {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) return true;
  const results = await Promise.allSettled(uniqueIds.map(async (id) => {
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      try {
        const path = `/hr/movements/${encodeURIComponent(id)}`;
        const movement = await api.get<EmployeeMovement>(path);
        const query = movement.updated_at ? `?expected_updated_at=${encodeURIComponent(movement.updated_at)}` : "";
        await api.delete(`${path}${query}`);
        window.dispatchEvent(new CustomEvent("employee-movement-created", { detail: { employee_id: movement.employee_id } }));
      } catch (error) {
        // A 404 means an earlier request already removed this soft-deleted row.
        if (!(error instanceof ApiClientError) || error.statusCode !== 404) throw error;
      }
    } else if (!getStoredLocalMovements().some((movement) => movement.id === id)) {
      throw new Error('This movement is read-only or is no longer available.');
    }
    deleteLocalMovement(id);
  }));
  const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
  if (failures.length) {
    throw new MovementDeletionError(
      `Failed to delete ${failures.length} of ${uniqueIds.length} selected record(s): ${failures[0].reason?.message || "Request failed"}`,
      uniqueIds.filter((_, index) => results[index].status === 'rejected'),
    );
  }
  return true;
}

interface CreateMovementParams {
  form: MovementFormData;
  employee: MovementEmployeeInput;
  currentUser?: { id?: string; email?: string; displayName?: string } | null;
  applyToEmployee?: boolean;
}

export function buildMovementCreateRequest({
  form, employee, applyToEmployee = true, documentUrl = null, documentName = null,
}: CreateMovementParams & { documentUrl?: string | null; documentName?: string | null }): MovementCreateRequest {
  const { title, prev, next, employeeUpdates } = buildMovementChanges(form, employee);
  return {
    employee_id: employee.id,
    movement_type: form.movement_type,
    title,
    effective_date: form.effective_date,
    previous_values: prev,
    new_values: next,
    remarks: form.remarks,
    document_url: documentUrl,
    document_name: documentName,
    branch_id: form.target_branch_id !== undefined ? form.target_branch_id : employee.branch_id,
    employee_changes: applyToEmployee ? employeeUpdates : {},
  };
}

export async function recordEmployeeMovement({
  form, employee, applyToEmployee = true,
}: CreateMovementParams): Promise<EmployeeMovement> {
  let documentUrl: string | null = null;
  let documentName: string | null = null;

  if (form.document_file) {
    const s3Item = await uploadFileToS3(form.document_file, { purpose: "employee-profile", ownerId: employee.id });
    documentUrl = s3Item.url;
    documentName = form.document_file.name;
  }

  return persistMovementRecord(buildMovementCreateRequest({ form, employee, applyToEmployee, documentUrl, documentName }));
}

