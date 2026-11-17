import type { Employee } from "../types";
import { groupedRecordValues } from "./employeeFormXlsxRecords";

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
export const EMPLOYEE_XLSX_DATE_COLUMNS = [...[7, 19, 32, 41, 42, 46, 47, 50, 51, 66, 75, 90].map(column => column + 1), 92];
export const EMPLOYEE_XLSX_NUMBER_COLUMNS = [56, 59, 72, 73, 87, 91, 92, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105].map(column => column + 1 + (column >= 91 ? 1 : 0));

const present = (...values: EmployeeXlsxValue[]) => values.find(value => value !== undefined && value !== null && value !== "") ?? "";

/** Fixed columns and exactly one worksheet row per employee. */
export function getEmployeeFormXlsxRows(source: EmployeeXlsxSource, employeeNumber = 1): EmployeeXlsxValue[][] {
  const fullName = source.full_name || [source.last_name, source.first_name].filter(Boolean).join(" ");
  const nssf = source.nssf_info || source.hiring_info?.nssf_info;
  const registration = source.register_nssf ?? nssf?.register_nssf;
  const joiningDate = source.join_date || source.start_date;
  const workingSchedule = source.working_hour?.replace(/\s*\(44 hrs\/wk\)/gi, "").trim();
  const rateAmount = (name: string) => {
    const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
    return source.rate_items?.find(item => normalize(item.name) === normalize(name))?.amount ?? "";
  };
  const bank = source.bank_accounts?.length
    ? groupedRecordValues(source.bank_accounts, ["payment_method", "account_number"])
    : [source.bank_name, source.bank_account_number];
  const identification = source.identifications?.length
    ? groupedRecordValues(source.identifications, ["identification_type", "identification_number", "expiration_date"])
    : ["", source.national_id_number, ""];
  const contact = source.emergency_contacts?.length
    ? groupedRecordValues(source.emergency_contacts, ["contact_person", "relationship", "phone_number"])
    : [source.emergency_contact_name, "", source.emergency_phone_number];
  const row: EmployeeXlsxValue[] = [
    employeeNumber, source.employee_code || "", source.title || "", fullName,
    source.first_name, source.last_name, source.kh_name || source.foreign_name, source.gender, source.date_of_birth, source.marital_status, source.nationality, source.is_resident == null ? "" : source.is_resident ? "Resident" : "Non-Resident", source.blood_group, source.religion, source.employee_tax_number, present(source.nssf_number, nssf?.identity_code),
    ...bank, ...identification,
    source.current_address, source.permanent_address, source.phone, source.home_phone, source.office_phone, source.email, source.telegram_username,
    ...contact,
    ...groupedRecordValues(source.family_members, ["name", "relationship", "date_of_birth", "gender", "nationality", "tax_filing", "phone_number", "remark"]),
    ...groupedRecordValues(source.education_history, ["institue", "subject", "degree", "start_date", "end_date", "remark"]),
    ...groupedRecordValues(source.training_history, ["institue", "subject", "start_date", "end_date", "remark"]),
    ...groupedRecordValues(source.employment_history, ["company_name", "start_date", "end_date", "designation", "supervisor_name", "supervisor_phone_number", "remark", "rate", "reason_for_leaving"]),
    ...groupedRecordValues(source.achievement_history, ["title", "year_awarded", "country", "program_name", "organizer_name", "remark"]),
    registration == null ? "" : registration ? "Yes" : "No", present(nssf?.identity_code, source.nssf_number), joiningDate || nssf?.joining_date, nssf?.first_name_latin, nssf?.last_name_latin, nssf?.first_name_kh, nssf?.last_name_kh, nssf?.monthly_wage_type, nssf?.monthly_wage, nssf?.seniority_pension_fund, nssf?.remark,
    joiningDate, source.division, source.department, present(source.bu_full_name, source.branches?.name, source.code_bu), present(source.site, source.work_locations?.name, source.working_location), present(source.position, source.role), source.employment_type, source.employee_level, source.line_manager, source.head_of_department, source.leave_approval_condition, workingSchedule, present(source.basic_salary, source.contract_rate), source.payroll_structure,
    source.contract_type, source.contract_effective_date, present(source.contract_end_date, source.fdc_end_date), present(source.contract_rate, source.basic_salary), source.contract_rate_after, source.contract_remark,
    source.apply_day_in_month ? present(source.day_in_month_value, source.hiring_info?.day_in_month_value, source.day_in_month_mode, source.hiring_info?.day_in_month_mode) : source.apply_day_in_month === false ? "No" : "", source.apply_working_hours_per_day ? present(source.working_hours_per_day_value, source.hiring_info?.working_hours_per_day_value, source.working_hours_per_day_mode, source.hiring_info?.working_hours_per_day_mode) : source.apply_working_hours_per_day === false ? "No" : "", source.tax_salary,
    ...["Gasoline", "Attendance", "Accommodation", "Transportation", "Parking", "Phone", "13th month salary", "N.OT Allowance", "Position"].map(rateAmount),
  ];
  return [row.map(value => value ?? "")];
}
