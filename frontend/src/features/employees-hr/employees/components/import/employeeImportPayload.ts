import { normalizePhone } from "@/lib/phoneUtils";
import { normalizeStatus } from "./fieldNormalizer";
import type { ParsedEmployeeRow } from "./types";

interface ImportLookup { id: string; name?: string; full_name?: string; first_name?: string; last_name?: string; employee_code?: string; branch_id?: string; location?: string }
const match = (left?: string | null, right?: string | null) => !!left && !!right && left.trim().toLowerCase() === right.trim().toLowerCase();

export function employeeImportPayload(row: ParsedEmployeeRow, branches: ImportLookup[], sites: ImportLookup[], employees: ImportLookup[]) {
  const branch = row.buName ? branches.find(item => match(item.name, row.buName)) : branches[0];
  if (row.buName && !branch) throw new Error(`Unknown Business Unit at row ${row.rowNumber}`);
  const site = sites.find(item => match(item.name, row.siteName) && (!branch || item.branch_id === branch.id));
  if (row.siteName && !site) throw new Error(`Unknown Site for Business Unit at row ${row.rowNumber}`);
  const manager = employees.find(item => match(item.id, row.reportsTo) || match(item.employee_code, row.reportsTo) || match(item.full_name || `${item.last_name || ""} ${item.first_name || ""}`.trim(), row.reportsTo));
  const parts = row.fullName.trim().split(/\s+/);
  const extras = row.employeeData || {};
  const { nssf_info, day_in_month_mode, day_in_month_value, working_hours_per_day_mode, working_hours_per_day_value, ...storedExtras } = extras;
  const date = row.joinDate || new Date().toISOString().slice(0, 10);
  return {
    employee_code: row.employeeCode || null, first_name: row.firstName || parts[0], last_name: row.lastName || parts.slice(1).join(" ") || "-",
    full_name: row.fullName, display_name: row.displayName || row.fullName, kh_name: row.khName || null, title: row.title || "Mr", gender: row.gender,
    date_of_birth: row.dob || null, marital_status: row.maritalStatus || "Single", nationality: row.nationality || "Khmer",
    national_id_number: row.nationalId || null, employee_tax_number: row.taxNumber || null, is_resident: true,
    branch_id: branch?.id || null, bu_full_name: branch?.name || null, default_work_location_id: site?.id || null,
    site: site?.name || null, working_location: site?.name || branch?.location || null,
    department: row.department || null, division: row.division || null, position: row.position || "Staff", role: row.position || "Staff",
    reports_to: manager?.id || null, line_manager: manager?.full_name || row.reportsTo || null,
    employment_type: row.employmentType || "FULL-TIME", employee_level: row.employeeLevel || null,
    join_date: date, start_date: date, contract_type: row.contractType || "PERMANENT (UDC)", contract_end_date: row.contractEndDate || null, fdc_end_date: row.contractEndDate || null,
    ...(row.annualLeaveDays != null ? { annual_leave_days: row.annualLeaveDays } : {}),
    status: normalizeStatus(row.status), hiring_status: normalizeStatus(row.status) === "onboarding" ? "probation" : "employed",
    basic_salary: row.basicSalary ?? null, contract_rate: row.basicSalary ?? null, tax_salary: row.basicSalary ?? null,
    tax_salary_currency: row.currency || "USD", tax_salary_frequency: row.frequency || "Monthly", contract_rate_currency: row.currency || "USD", contract_rate_frequency: row.frequency || "Monthly",
    bank_name: row.bankName || null, bank_account_number: row.bankAccountNumber || null, nssf_number: row.nssfNumber || nssf_info?.identity_code || null,
    payroll_structure: row.payrollStructure || "Standard Monthly", email: row.email?.trim().toLowerCase() || null,
    phone: row.phone ? normalizePhone(row.phone) : null, current_address: row.currentAddress || null, permanent_address: row.permanentAddress || row.currentAddress || null,
    emergency_contact_name: row.emergencyContactName || null, emergency_phone_number: row.emergencyPhone || null, biometric_user_id: row.biometricId || null,
    ...storedExtras,
    ...(row.employeeData ? { contract_effective_date: storedExtras.contract_effective_date || null } : {}),
    ...(row.employeeData ? { hiring_info: { nssf_info: nssf_info || null, day_in_month_mode, day_in_month_value, working_hours_per_day_mode, working_hours_per_day_value } } : {}),
  };
}
