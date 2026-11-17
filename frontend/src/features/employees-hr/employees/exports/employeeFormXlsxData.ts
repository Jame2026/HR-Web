import type { Employee } from "../types";

export type EmployeeXlsxSource = Partial<Employee> & {
  hiring_info?: {
    nssf_info?: Employee["nssf_info"];
    day_in_month_value?: string | number;
    day_in_month_mode?: string;
    working_hours_per_day_value?: string | number;
    working_hours_per_day_mode?: string;
  };
};
export type EmployeeXlsxValue = string | number | boolean | null | undefined;
const REPEATED_KEYS = ["bank_accounts", "identifications", "emergency_contacts", "family_members", "education_history", "training_history", "employment_history", "achievement_history"] as const;
export const EMPLOYEE_XLSX_DATE_COLUMNS = [...[7, 19, 32, 41, 42, 46, 47, 50, 51, 66, 75, 90].map(column => column + 1), 92];
export const EMPLOYEE_XLSX_NUMBER_COLUMNS = [56, 59, 72, 73, 87, 91, 92, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105].map(column => column + 1 + (column >= 91 ? 1 : 0));

const present = (...values: EmployeeXlsxValue[]) => values.find(value => value !== undefined && value !== null && value !== "") ?? "";

function recordValues(record: object | undefined, keys: string[]): EmployeeXlsxValue[] {
  return keys.map(key => (record as Record<string, EmployeeXlsxValue> | undefined)?.[key] ?? "");
}

/** One continuation row per nested record index; scalar values appear only once. */
export function getEmployeeFormXlsxRows(source: EmployeeXlsxSource, employeeNumber = 1): EmployeeXlsxValue[][] {
  const length = Math.max(1, ...REPEATED_KEYS.map(key => source[key]?.length || 0));
  const fullName = source.full_name || [source.last_name, source.first_name].filter(Boolean).join(" ");
  const nssf = source.nssf_info || source.hiring_info?.nssf_info;
  const registration = source.register_nssf ?? nssf?.register_nssf;
  const joiningDate = source.join_date || source.start_date;
  const workingSchedule = source.working_hour?.replace(/\s*\(44 hrs\/wk\)/gi, "").trim();
  const rateAmount = (name: string) => {
    const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
    return source.rate_items?.find(item => normalize(item.name) === normalize(name))?.amount ?? "";
  };
  const scalar = (index: number, values: EmployeeXlsxValue[]) => index === 0 ? values : values.map(() => "");
  return Array.from({ length }, (_, index) => {
    const bank = source.bank_accounts?.[index];
    const identification = source.identifications?.[index];
    const contact = source.emergency_contacts?.[index];
    const row: EmployeeXlsxValue[] = [
      employeeNumber, source.employee_code || "", source.title || "", fullName,
      ...scalar(index, [source.first_name, source.last_name, source.kh_name || source.foreign_name, source.gender, source.date_of_birth, source.marital_status, source.nationality, source.is_resident == null ? "" : source.is_resident ? "Resident" : "Non-Resident", source.blood_group, source.religion, source.employee_tax_number, present(source.nssf_number, nssf?.identity_code)]),
      bank ? bank.payment_method : index === 0 ? source.bank_name : "",
      bank ? bank.account_number : index === 0 ? source.bank_account_number : "",
      identification?.identification_type || "", identification?.identification_number || (index === 0 ? source.national_id_number : ""), identification?.expiration_date || "",
      ...scalar(index, [source.current_address, source.permanent_address, source.phone, source.home_phone, source.office_phone, source.email, source.telegram_username]),
      contact?.contact_person || (index === 0 ? source.emergency_contact_name : ""), contact?.relationship || "", contact?.phone_number || (index === 0 ? source.emergency_phone_number : ""),
      ...recordValues(source.family_members?.[index], ["name", "relationship", "date_of_birth", "gender", "nationality", "tax_filing", "phone_number", "remark"]),
      ...recordValues(source.education_history?.[index], ["institue", "subject", "degree", "start_date", "end_date", "remark"]),
      ...recordValues(source.training_history?.[index], ["institue", "subject", "start_date", "end_date", "remark"]),
      ...recordValues(source.employment_history?.[index], ["company_name", "start_date", "end_date", "designation", "supervisor_name", "supervisor_phone_number", "remark", "rate", "reason_for_leaving"]),
      ...recordValues(source.achievement_history?.[index], ["title", "year_awarded", "country", "program_name", "organizer_name", "remark"]),
      ...scalar(index, [registration == null ? "" : registration ? "Yes" : "No", present(nssf?.identity_code, source.nssf_number), joiningDate || nssf?.joining_date, nssf?.first_name_latin, nssf?.last_name_latin, nssf?.first_name_kh, nssf?.last_name_kh, nssf?.monthly_wage_type, nssf?.monthly_wage, nssf?.seniority_pension_fund, nssf?.remark]),
      ...scalar(index, [joiningDate, source.division, source.department, present(source.bu_full_name, source.branches?.name, source.code_bu), present(source.site, source.work_locations?.name, source.working_location), present(source.position, source.role), source.employment_type, source.employee_level, source.line_manager, source.head_of_department, source.leave_approval_condition, workingSchedule, present(source.basic_salary, source.contract_rate), source.payroll_structure]),
      ...scalar(index, [source.contract_type, source.contract_effective_date, present(source.contract_end_date, source.fdc_end_date), present(source.contract_rate, source.basic_salary), source.contract_rate_after, source.contract_remark]),
      ...scalar(index, [source.apply_day_in_month ? present(source.day_in_month_value, source.hiring_info?.day_in_month_value, source.day_in_month_mode, source.hiring_info?.day_in_month_mode) : source.apply_day_in_month === false ? "No" : "", source.apply_working_hours_per_day ? present(source.working_hours_per_day_value, source.hiring_info?.working_hours_per_day_value, source.working_hours_per_day_mode, source.hiring_info?.working_hours_per_day_mode) : source.apply_working_hours_per_day === false ? "No" : "", source.tax_salary]),
      ...scalar(index, ["Gasoline", "Attendance", "Accommodation", "Transportation", "Parking", "Phone", "13th month salary", "N.OT Allowance", "Position"].map(rateAmount)),
    ];
    return row.map(value => value ?? "");
  });
}
