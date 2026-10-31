import { formatKhmerFullName } from "@/features/workforce/employees/nameUtils";
import type { EmployeeMovement } from "../types";
import type { MovementEmployeeInput } from "./movementPayloadBuilder";
import { recordTable } from "@/features/workforce/onboarding/services/recordTable";
import { updateEmployee } from "@/features/workforce/employees/services/employeeService";

export async function updateEmployeeOnMovement(
  employeeId: string,
  employeeUpdates: Record<string, any>
) {
  if (Object.keys(employeeUpdates).length === 0) return;
  try {
    const { error: updateError } = await updateEmployee(employeeId, employeeUpdates);
    if (updateError) throw new Error(updateError.message);
  } catch (empErr) {
    console.warn("Could not live-update employee table:", empErr);
  }
}

export async function persistMovementRecord(
  newMovement: EmployeeMovement,
  employee: MovementEmployeeInput,
  employeeUpdates: Record<string, any>,
  actorName: string
): Promise<string | null> {
  let createdDbId: string | null = null;

  try {
    const { data, error } = await recordTable("employee_movements")
      .insert({
        employee_id: newMovement.employee_id,
        movement_type: newMovement.movement_type,
        title: newMovement.title,
        effective_date: newMovement.effective_date,
        previous_values: newMovement.previous_values || {},
        new_values: newMovement.new_values || {},
        remarks: newMovement.remarks || null,
        document_url: newMovement.document_url || null,
        document_name: newMovement.document_name || null,
        branch_id: newMovement.branch_id || null,
        created_by: newMovement.created_by || null,
        created_by_name: newMovement.created_by_name || null,
      })
      .select("id")
      .single();

    if (!error && data?.id) {
      createdDbId = data.id;
    }
  } catch (err) {
    console.warn("Could not insert to employee_movements table:", err);
  }

  // The server writes the audit entry when the movement is created.

  return createdDbId;
}

export async function recordInitialJoiningMovement(
  employee: any,
  actorName: string = "HR Admin"
): Promise<EmployeeMovement> {
  const site =
    employee.site ||
    employee.code_bu ||
    (Array.isArray(employee.branches) ? employee.branches[0]?.name : employee.branches?.name) ||
    employee.work_locations?.name ||
    "-";
  const department = employee.department || employee.division || "-";
  const division = employee.division || "-";
  const role = employee.position || employee.role || employee.employee_level || "Staff";
  const supervisor = employee.line_manager || employee.reports_to || "-";
  const contractType = employee.contract_type || "PERMANENT (UDC)";
  const employeeType = employee.employment_type || "Full Time";
  const rawSalary = employee.basic_salary ?? employee.contract_rate ?? 0;
  const rawSalaryAfter = employee.contract_rate_after ?? 0;
  const remarks = employee.contract_remark || "Initial Employment Joining Record";
  const joinDate = employee.join_date || employee.start_date || new Date().toISOString().split("T")[0];

  const initialMovement: EmployeeMovement = {
    id: `join-${employee.id}`,
    employee_id: employee.id,
    movement_type: "change_contract",
    title: "Join",
    effective_date: joinDate,
    previous_values: {},
    new_values: {
      site,
      division,
      department,
      head_of_department: employee.head_of_department || "-",
      approval_condition: employee.leave_approval_condition || "-",
      bu_full_name: employee.bu_full_name || employee.code_bu || "-",
      role,
      position: employee.position || employee.role || "-",
      employee_level: employee.employee_level || "-",
      contract_type: contractType,
      contract_start_date: employee.contract_effective_date || joinDate,
      contract_end_date: employee.contract_end_date || employee.fdc_end_date || "",
      employment_type: employeeType,
      working_shift: employee.working_hour || "-",
      supervisor,
      new_salary: rawSalary,
      salary_after_contract: rawSalaryAfter,
      basic_salary: rawSalary,
    },
    remarks,
    created_by_name: actorName,
    created_at: new Date().toISOString(),
    employees: {
      id: employee.id,
      first_name: employee.first_name || "",
      last_name: employee.last_name || "",
      role: employee.role || employee.position || "Staff",
      department: employee.department || "",
      avatar_url: employee.avatar_url || null,
      branch_id: employee.branch_id || null,
      branches: employee.branches,
      work_locations: employee.work_locations,
    },
  };

  await persistMovementRecord(initialMovement, employee, {}, actorName);
  return initialMovement;
}
