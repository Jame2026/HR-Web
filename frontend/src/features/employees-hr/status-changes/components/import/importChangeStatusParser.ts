import type { MovementType, EmployeeMovement } from "../../types";
import {
  appendDedupeError,
  buildEmployeeLookupMaps,
  cleanField,
  findConflictRecord,
  findMatchingEmployee,
  mapStatusType,
  normalizeDate,
  parseNum,
  readRowValue,
  resolveDisplayName,
} from "./importChangeStatusParserHelpers";

export { normalizeDate, mapStatusType };

export interface ParsedMovementRow {
  rowNumber: number;
  effectiveDate: string;
  statusType: string;
  movementType: MovementType;
  employeeCode: string;
  employeeName: string;
  matchedEmployee?: any;
  division: string;
  department: string;
  position: string;
  bu: string;
  site: string;
  contractType: string;
  contractDate: string;
  employeeLevel: string;
  employeeType: string;
  supervisor: string;
  headOfDepartment: string;
  salary: string;
  salaryNum?: number;
  salaryAfterProbation: string;
  salaryAfterProbNum?: number;
  remarks: string;
  status: string;
  isValid: boolean;
  isDuplicate?: boolean;
  errors: string[];
  /** The existing record this row collided with, so a reviewer can inspect why it was flagged. */
  conflict?: {
    title: string;
    effectiveDate: string;
    recordedBy: string;
    recordedAt: string;
  };
}

function parseMovementRow(
  row: Record<string, any>,
  idx: number,
  employees: any[],
  empByCode: Map<string, any>,
  empByName: Map<string, any>,
  existingMovements: EmployeeMovement[],
  seenInBatch: Set<string>
): ParsedMovementRow {
  const effectiveDateRaw = readRowValue(row, 1, "effectivedate", "effective_date", "date");
  const statusTypeRaw = readRowValue(row, 2, "statustype", "status_type", "type") || "Change Status";
  const employeeCodeRaw = readRowValue(row, 3, "employeecode", "employee_code", "candidatecode", "code", "id");
  const employeeNameRaw = readRowValue(row, 4, "employeename", "employee_name", "name", "employee", "fullname");
  const divisionRaw = readRowValue(row, 5, "division");
  const departmentRaw = readRowValue(row, 6, "department", "dept");
  const positionRaw = readRowValue(row, 7, "position", "designation", "role");
  const buRaw = readRowValue(row, 8, "businessunit", "businessunitbu", "bu", "branch");
  const siteRaw = readRowValue(row, 9, "site", "worklocation", "location");
  const contractTypeRaw = readRowValue(row, 10, "contracttype", "contract_type", "contract");
  const contractDateRaw = readRowValue(row, 11, "contractdate", "contractperiod", "period", "joiningdate");
  const employeeLevelRaw = readRowValue(row, 12, "employeelevel", "employee_level", "level");
  const employeeTypeRaw = readRowValue(row, 13, "employeetype", "employee_type", "employmenttype");
  const supervisorRaw = readRowValue(row, 14, "supervisor", "linemanager", "manager", "reports_to");
  const headOfDepartmentRaw = readRowValue(row, 15, "headofdivdepart", "headofdivdepartment", "headofdivisiondepartment", "headofdepartment", "head_of_department", "departmenthead", "divisionhead");
  const salaryRaw = readRowValue(row, 16, "salary", "rate", "basicsalary", "amount");
  const salaryAfterProbRaw = readRowValue(row, 17, "salaryafterprobation", "salary_after_probation", "afterprobationsalary");
  const remarkRaw = readRowValue(row, 18, "remark", "remarks", "reason");
  const statusRaw = readRowValue(row, 19, "status") || "Recorded";

  const errors: string[] = [];
  const matched = findMatchingEmployee(employeeCodeRaw, employeeNameRaw, employees, empByCode, empByName);
  if (!matched) errors.push(`Employee not found (${employeeCodeRaw || employeeNameRaw || "Missing"})`);

  const effectiveDate = normalizeDate(effectiveDateRaw);
  if (!effectiveDate || effectiveDate === "—") errors.push("Invalid Effective Date");

  const movType = mapStatusType(statusTypeRaw);
  const isJoin = statusTypeRaw.trim().toLowerCase() === "join";
  const employeeHistory = matched
    ? existingMovements.filter((em) => em.employee_id === matched.id || em.employees?.id === matched.id)
    : [];
  const employeeKey = matched?.id || employeeCodeRaw || employeeNameRaw;
  const dedupeKey = (isJoin ? `${employeeKey}_join` : `${employeeKey}_${effectiveDate}_${movType}`).toLowerCase();
  const conflictRecord = findConflictRecord(matched, isJoin, employeeHistory, effectiveDate, movType, statusTypeRaw);

  appendDedupeError(errors, conflictRecord, isJoin, employeeHistory.length, seenInBatch, dedupeKey);

  const salaryNum = parseNum(salaryRaw) ?? (matched ? parseNum(String(matched.contract_rate ?? matched.basic_salary ?? "")) : undefined);
  const salaryAfterProbNum = parseNum(salaryAfterProbRaw) ?? (matched ? parseNum(String(matched.contract_rate_after ?? "")) : undefined);

  return {
    rowNumber: idx + 1,
    effectiveDate,
    statusType: statusTypeRaw,
    movementType: movType,
    employeeCode: matched ? (matched.employee_code || matched.biometric_user_id || employeeCodeRaw) : employeeCodeRaw,
    employeeName: resolveDisplayName(matched, employeeNameRaw),
    matchedEmployee: matched,
    division: cleanField(divisionRaw, matched?.division || "—"),
    department: cleanField(departmentRaw, matched?.department || "General"),
    position: cleanField(positionRaw, matched?.role || "Staff"),
    bu: cleanField(buRaw, matched?.branches?.name || "Main BU"),
    site: cleanField(siteRaw, matched?.work_locations?.name || "Main Office"),
    contractType: cleanField(contractTypeRaw, matched?.contract_type || "FDC"),
    contractDate: cleanField(contractDateRaw, "Ongoing"),
    employeeLevel: cleanField(employeeLevelRaw, matched?.employee_level || "—"),
    employeeType: cleanField(employeeTypeRaw, matched?.employment_type || "Full Time"),
    supervisor: cleanField(supervisorRaw, matched?.supervisor || matched?.line_manager || "—"),
    headOfDepartment: cleanField(headOfDepartmentRaw, matched?.head_of_department || "—"),
    salary: salaryNum != null ? `$${salaryNum.toFixed(2)}` : cleanField(salaryRaw, "—"),
    salaryNum,
    salaryAfterProbation: salaryAfterProbNum != null ? `$${salaryAfterProbNum.toFixed(2)}` : cleanField(salaryAfterProbRaw, "—"),
    salaryAfterProbNum,
    remarks: cleanField(remarkRaw, "—"),
    status: cleanField(statusRaw, "Recorded"),
    isValid: errors.length === 0,
    isDuplicate: Boolean(conflictRecord),
    errors,
    conflict: conflictRecord
      ? {
          title: conflictRecord.title || statusTypeRaw,
          effectiveDate: normalizeDate(conflictRecord.effective_date),
          recordedBy: conflictRecord.created_by_name || "—",
          recordedAt: conflictRecord.created_at ? normalizeDate(conflictRecord.created_at) : "—",
        }
      : undefined,
  };
}

export function parseMovementRows(
  rawData: Record<string, any>[],
  employees: any[],
  existingMovements: EmployeeMovement[] = []
): ParsedMovementRow[] {
  const { empByCode, empByName } = buildEmployeeLookupMaps(employees);
  const seenInBatch = new Set<string>();
  return rawData.map((row, idx) =>
    parseMovementRow(row, idx, employees, empByCode, empByName, existingMovements, seenInBatch)
  );
}
