import type { EmployeeFormState } from "../../types";
import type { ColumnMappingState, ParsedEmployeeRow } from "./types";
import { normalizeGender, normalizeStatus, parseExcelDate, parseSalary } from "./fieldNormalizer";
import { fullFormValue, fullFormRecords, importBoolean, importCellText } from "./fullFormRecords";
import { splitGroupedRecordValue } from "../../exports/employeeFormXlsxRecords";

function parseEmployee(rows: Record<string, unknown>[], mapping: ColumnMappingState): ParsedEmployeeRow {
  const row = rows[0];
  const errors: string[] = [];
  const get = (key: string) => importCellText(row[mapping[key]]);
  const first = (key: string) => importCellText(splitGroupedRecordValue(get(key))[0]);
  const latestText = (value: string) => importCellText(splitGroupedRecordValue(value).at(-1));
  const read = (section: string, label: string) => fullFormValue(row, section, label, mapping);
  const date = (value: string, label: string) => {
    const parsed = parseExcelDate(value);
    if (value && !parsed) errors.push(`Invalid ${label}`);
    return parsed;
  };
  const amount = (value: string, label: string) => {
    const parsed = parseSalary(value);
    if (value && parsed === null) errors.push(`Invalid or masked ${label}`);
    return parsed;
  };
  const firstName = get("firstName");
  const lastName = get("lastName");
  const fullName = get("fullName") || `${lastName} ${firstName}`.trim();
  if (!fullName) errors.push("Missing Full Name");
  const joinDate = date(get("joinDate"), "Joining Date");
  const nssfNumber = read("Employee Info", "NSSF Number") || get("nssfNumber");
  const dayValue = read("Payroll Structure", "Apply Day in Month");
  const hoursValue = read("Payroll Structure", "Apply Day in Hours Per Day");
  const extras: Record<string, unknown> = {
    ...fullFormRecords(rows, errors, mapping),
    is_resident: read("Employee Info", "Resident Status") ? importBoolean(read("Employee Info", "Resident Status")) : true,
    blood_group: read("Employee Info", "Blood Group"), religion: read("Employee Info", "Religion"),
    home_phone: read("Contact Info", "Home Phone"), office_phone: read("Contact Info", "Office Phone"), telegram_username: read("Contact Info", "Telegram Username"),
    head_of_department: read("Joining Info", "Head of Department"), leave_approval_condition: read("Joining Info", "Approval Condition"), working_hour: read("Joining Info", "Working Schedule"),
    contract_effective_date: date(latestText(read("Contract Info", "Effective Date*")), "Contract Effective Date") || "",
    contract_rate: amount(latestText(read("Contract Info", "Salary*")), "Contract Salary"),
    contract_rate_after: amount(latestText(read("Contract Info", "Salary After Probation*")), "Salary After Probation"),
    contract_remark: latestText(read("Contract Info", "Remark")),
    tax_salary: amount(read("Tax Info", "Tax Salary"), "Tax Salary"),
    register_nssf: importBoolean(read("NSSF Info", "NSSF Registered")),
    nssf_info: {
      identity_code: get("nssfNumber"), joining_date: date(read("NSSF Info", "Joining Date"), "NSSF Joining Date") || joinDate || "",
      first_name_latin: read("NSSF Info", "First Name*"), last_name_latin: read("NSSF Info", "Last Name*"),
      first_name_kh: read("NSSF Info", "First Name in Khmer"), last_name_kh: read("NSSF Info", "Last Name in Khmer"),
      monthly_wage_type: read("NSSF Info", "Monthly Wage Type*"), monthly_wage: read("NSSF Info", "Monthly Wage*"),
      seniority_pension_fund: read("NSSF Info", "Seniority Pension Fund Payment"), remark: read("NSSF Info", "Remark"),
    },
    apply_day_in_month: !!dayValue && !/^(no|false)$/i.test(dayValue), day_in_month_value: /^(no|false)$/i.test(dayValue) ? "" : dayValue,
    day_in_month_mode: /^\d+(\.\d+)?$/.test(dayValue) ? "manual" : dayValue,
    apply_working_hours_per_day: !!hoursValue && !/^(no|false)$/i.test(hoursValue), working_hours_per_day_value: /^(no|false)$/i.test(hoursValue) ? "" : hoursValue,
    working_hours_per_day_mode: /^\d+(\.\d+)?$/.test(hoursValue) ? "manual" : hoursValue,
    rate_items: ["Gasoline", "Attendance", "Accommodation", "Transportation", "Parking", "Phone", "13th month salary", "N.OT Allowance", "Position"].flatMap(name => {
      const value = read("Rate Item Info", name);
      return value ? [{ name, amount: amount(value, `rate item ${name}`), remark: "" }] : [];
    }),
  };
  const dob = date(get("dob"), "Date of Birth");
  const basicSalary = amount(get("basicSalary"), "Salary");
  const contractEndDate = latestText(read("Contract Info", "End Date"));
  return {
    rowNumber: Number(row.__rowNumber), fullName, firstName, lastName, khName: get("khName"), employeeCode: get("employeeCode"), title: get("title"),
    gender: normalizeGender(get("gender")), dob, maritalStatus: get("maritalStatus") || "Single", nationality: get("nationality"), nationalId: first("nationalId"), taxNumber: get("taxNumber"),
    buName: get("buName"), siteName: get("siteName"), department: get("department"), division: get("division"), position: get("position"), role: get("position"), reportsTo: get("reportsTo"),
    employmentType: get("employmentType"), employeeLevel: get("employeeLevel"), joinDate, contractType: latestText(read("Contract Info", "Contract Type*")), contractEndDate: date(/^(ongoing|never|continuous)$/i.test(contractEndDate) ? "" : contractEndDate, "Contract End Date"), status: normalizeStatus(get("status")),
    basicSalary, bankName: first("bankName"), bankAccountNumber: first("bankAccountNumber"), nssfNumber, payrollStructure: get("payrollStructure"),
    email: get("email"), phone: get("phone"), currentAddress: get("currentAddress"), permanentAddress: get("permanentAddress"), emergencyContactName: first("emergencyContactName"), emergencyPhone: first("emergencyPhone"),
    employeeData: extras as Partial<EmployeeFormState>, isValid: errors.length === 0, errors,
  };
}

export function parseFullFormRows(rawRows: Record<string, unknown>[], mapping: ColumnMappingState): ParsedEmployeeRow[] {
  const groups: Record<string, unknown>[][] = [];
  let previous = "";
  for (const row of rawRows) {
    const numberColumn = (row.__columns as { key: string; label: string }[]).find(column => column.label === "No.")?.key || "";
    const identityValues = [row[numberColumn], row[mapping.employeeCode], row[mapping.fullName]];
    const identity = identityValues.map(value => value ?? "").join("|");
    const blankIdentity = identityValues.every(value => value == null || String(value).trim() === "");
    const continuation = !row[mapping.firstName] && !row[mapping.lastName] && !row[mapping.joinDate];
    if (groups.length && continuation && (blankIdentity || identity === previous)) groups[groups.length - 1].push(row);
    else groups.push([row]);
    if (!blankIdentity) previous = identity;
  }
  return groups.map(rows => parseEmployee(rows, mapping));
}
