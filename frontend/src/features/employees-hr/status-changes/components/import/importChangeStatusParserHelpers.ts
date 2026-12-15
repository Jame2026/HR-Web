import type { MovementType, EmployeeMovement } from "../../types";

const MONTHS: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
};

const DD_MON_YYYY_RE = /^(\d{1,2})[/-]([a-zA-Z]{3,9})[/-](\d{4})$/;
const DD_MM_YYYY_RE = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/;
const YYYY_MM_DD_RE = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/;
const NUMBER_RE = /[\d,.]+/;
const PREFIX_TITLE_RE = /^(mr|mrs|ms|miss|dr|lok|lok chumteav)[.\s]+/i;
const NON_ALNUM_RE = /[^a-z0-9]/g;
const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);
const MS_PER_DAY = 86400000;

function parseDelimitedDate(str: string): string | null {
  const ddMonyyyy = DD_MON_YYYY_RE.exec(str);
  if (ddMonyyyy) {
    const day = ddMonyyyy[1].padStart(2, "0");
    const mStr = ddMonyyyy[2].toLowerCase().slice(0, 3);
    const mNum = MONTHS[mStr] || "01";
    return `${ddMonyyyy[3]}-${mNum}-${day}`;
  }

  const ddmmyyyy = DD_MM_YYYY_RE.exec(str);
  if (ddmmyyyy) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2].padStart(2, "0")}-${ddmmyyyy[1].padStart(2, "0")}`;
  }

  const yyyymmdd = YYYY_MM_DD_RE.exec(str);
  if (yyyymmdd) {
    return `${yyyymmdd[1]}-${yyyymmdd[2].padStart(2, "0")}-${yyyymmdd[3].padStart(2, "0")}`;
  }

  return null;
}

function parseExcelSerialDate(val: any, str: string): string | null {
  const numVal = Number(str);
  const isSerialRange = !Number.isNaN(numVal) && numVal > 20000 && numVal < 70000;
  if (typeof val !== "number" && !isSerialRange) return null;

  const d = new Date(EXCEL_EPOCH_MS + numVal * MS_PER_DAY);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().split("T")[0];
}

export const normalizeDate = (val: any): string => {
  const todayIso = () => new Date().toISOString().split("T")[0];
  if (!val) return todayIso();
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().split("T")[0];
  }
  const str = String(val).trim();
  if (!str || str === "—" || str === "-") return todayIso();

  const delimited = parseDelimitedDate(str);
  if (delimited) return delimited;

  const excelDate = parseExcelSerialDate(val, str);
  if (excelDate) return excelDate;

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().split("T")[0];
  return str;
};

export const mapStatusType = (raw: string): MovementType => {
  const norm = (raw || "").toLowerCase().trim();
  if (norm.includes("promo")) return "promote";
  if (norm.includes("transfer")) return "transfer";
  if (norm.includes("demot")) return "demote";
  if (norm.includes("pass") || norm.includes("confirmed")) return "pass_probation";
  if (norm.includes("probation")) return "probation";
  if (norm.includes("salary") || norm.includes("increment") || norm.includes("adjust") || norm.includes("increase")) return "salary_adjustment";
  if (norm.includes("contract") || norm.includes("renew")) return "change_contract";
  return "transfer";
};

export const parseNum = (str?: string): number | undefined => {
  if (!str || str.includes("*") || str === "—" || str === "-") return undefined;
  const match = NUMBER_RE.exec(str);
  if (!match) return undefined;
  const num = Number.parseFloat(match[0].replaceAll(",", ""));
  return Number.isNaN(num) ? undefined : num;
};

const cleanStr = (s?: any) =>
  String(s ?? "").toLowerCase().replace(PREFIX_TITLE_RE, "").replaceAll(NON_ALNUM_RE, "");

export const cleanField = (val: string, fallback = "—") => (!val || val === "-" || val === "—" ? fallback : val);

function indexEmployeeCode(emp: any, empByCode: Map<string, any>) {
  if (emp.employee_code) {
    const code = String(emp.employee_code).toLowerCase().trim();
    empByCode.set(code, emp);
    empByCode.set(code.replace(/^0+/, ""), emp);
    empByCode.set(cleanStr(code), emp);
  }
  if (emp.candidate_code) empByCode.set(cleanStr(emp.candidate_code), emp);
  if (emp.biometric_user_id) {
    const bio = String(emp.biometric_user_id).toLowerCase().trim();
    empByCode.set(bio, emp);
    empByCode.set(cleanStr(bio), emp);
  }
  if (emp.id) empByCode.set(String(emp.id).toLowerCase().trim(), emp);
}

function indexEmployeeName(emp: any, empByName: Map<string, any>) {
  const l = (emp.last_name || "").trim();
  const f = (emp.first_name || "").trim();
  if (l || f) {
    empByName.set(cleanStr(`${l} ${f}`), emp);
    empByName.set(cleanStr(`${f} ${l}`), emp);
  }
  if (emp.display_name) empByName.set(cleanStr(emp.display_name), emp);
  if (emp.full_name) empByName.set(cleanStr(emp.full_name), emp);
}

export function buildEmployeeLookupMaps(employees: any[]) {
  const empByCode = new Map<string, any>();
  const empByName = new Map<string, any>();
  for (const emp of employees) {
    indexEmployeeCode(emp, empByCode);
    indexEmployeeName(emp, empByName);
  }
  return { empByCode, empByName };
}

function findRowKeyValue(row: Record<string, any>, cleanKey: string): string {
  for (const rowKey of Object.keys(row)) {
    if (rowKey.toLowerCase().replaceAll(NON_ALNUM_RE, "") !== cleanKey) continue;
    const val = String(row[rowKey] || "").trim();
    if (val) return val;
  }
  return "";
}

export function readRowValue(row: Record<string, any>, colIdx: number, ...keys: string[]): string {
  for (const k of keys) {
    const val = findRowKeyValue(row, k.toLowerCase().replaceAll(NON_ALNUM_RE, ""));
    if (val) return val;
  }
  const fallbackVal = row[`__col_${colIdx}`];
  return fallbackVal != null ? String(fallbackVal).trim() : "";
}

export function findMatchingEmployee(
  employeeCodeRaw: string,
  employeeNameRaw: string,
  employees: any[],
  empByCode: Map<string, any>,
  empByName: Map<string, any>
) {
  if (employeeCodeRaw) {
    const byCode = empByCode.get(employeeCodeRaw.toLowerCase().trim()) || empByCode.get(cleanStr(employeeCodeRaw));
    if (byCode) return byCode;
  }
  if (!employeeNameRaw) return null;

  const byExactName = empByName.get(cleanStr(employeeNameRaw));
  if (byExactName) return byExactName;

  const cn = cleanStr(employeeNameRaw);
  return employees.find((e) => {
    const el = cleanStr(e.last_name);
    const ef = cleanStr(e.first_name);
    return Boolean(el && ef && cn.includes(el) && cn.includes(ef));
  }) ?? null;
}

export function findConflictRecord(
  matched: any,
  isJoin: boolean,
  employeeHistory: EmployeeMovement[],
  effectiveDate: string,
  movType: MovementType,
  statusTypeRaw: string
): EmployeeMovement | undefined {
  if (!matched) return undefined;
  if (isJoin) return employeeHistory.find((em) => em.title?.trim().toLowerCase() === "join");
  return employeeHistory.find(
    (em) =>
      normalizeDate(em.effective_date) === effectiveDate &&
      (em.movement_type === movType || em.title?.toLowerCase() === statusTypeRaw.toLowerCase())
  );
}

export function appendDedupeError(
  errors: string[],
  conflictRecord: EmployeeMovement | undefined,
  isJoin: boolean,
  employeeHistoryLength: number,
  seenInBatch: Set<string>,
  dedupeKey: string
) {
  if (conflictRecord) {
    errors.push(`Already exists: "${conflictRecord.title}" effective ${normalizeDate(conflictRecord.effective_date)}`);
    return;
  }
  if (isJoin && employeeHistoryLength > 0) {
    errors.push("Join history cannot be recreated after other change statuses");
    return;
  }
  if (seenInBatch.has(dedupeKey)) {
    errors.push("Duplicate entry in file");
    return;
  }
  seenInBatch.add(dedupeKey);
}

export function resolveDisplayName(matched: any, fallbackName: string): string {
  if (!matched) return fallbackName;
  const combined = `${matched.last_name || ""} ${matched.first_name || ""}`.trim();
  return combined || matched.display_name || matched.full_name;
}
