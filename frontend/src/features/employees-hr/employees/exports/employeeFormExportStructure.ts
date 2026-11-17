/** Section order from the supplied testing.xlsx, followed by form-only sections. */
export const EMPLOYEE_FORM_EXPORT_STRUCTURE = [
  { title: "Employee Info", keys: ["employee_code", "full_name", "first_name", "last_name", "kh_name", "gender", "date_of_birth", "marital_status", "nationality", "is_resident", "blood_group", "religion", "employee_tax_number", "nssf_number", "title", "display_name", "display_name_format", "foreign_name", "foreign_name_format", "dob_day", "dob_month", "dob_year", "fringe_benefit", "avatar_url"] },
  { title: "Employee Bank Account", keys: ["bank_accounts", "bank_name", "bank_account_number"] },
  { title: "Identification Info", keys: ["identifications", "national_id_number"] },
  { title: "Current Address Info", keys: ["current_address", "permanent_address", "permanent_city", "permanent_province", "permanent_postal_code", "permanent_country", "same_as_present_address"] },
  { title: "Contact Info", keys: ["phone", "home_phone", "office_phone", "email", "telegram_username", "telegram_chat_id"] },
  { title: "Emergency Contacts", keys: ["emergency_contacts", "emergency_contact_name", "emergency_phone_number"] },
  { title: "Family Member Info", keys: ["family_members"] },
  { title: "Education History Info", keys: ["education_history"] },
  { title: "Training History Info", keys: ["training_history"] },
  { title: "Employment History Info", keys: ["employment_history"] },
  { title: "Achievement & System Recognition Info", keys: ["achievement_history"] },
  { title: "NSSF Info", keys: ["register_nssf", "nssf_info"] },
  { title: "Joining Info", keys: ["join_date", "division", "department", "bu_full_name", "code_bu", "site", "working_location", "position", "role", "employment_type", "employee_level", "line_manager", "head_of_department", "leave_approval_condition", "working_hour", "basic_salary", "start_date", "total_working_days", "branch_id", "handle_bu", "default_work_location_id", "reports_to", "head_of_department_id", "working_shift_id", "schedule_template_id", "hiring_status", "status", "biometric_user_id", "send_invite"] },
  { title: "Contract Info", keys: ["contract_type", "contract_effective_date", "contract_end_date", "fdc_end_date", "contract_rate", "contract_rate_currency", "contract_rate_frequency", "contract_rate_after", "contract_rate_after_currency", "contract_rate_after_frequency", "contract_remark"] },
  { title: "Payroll Structure", keys: ["apply_day_in_month", "day_in_month_value", "day_in_month_mode", "apply_working_hours_per_day", "working_hours_per_day_value", "working_hours_per_day_mode", "payroll_structure"] },
  { title: "Tax Info", keys: ["tax_salary", "tax_salary_currency", "tax_salary_frequency", "tax_method"] },
  { title: "Rate Item Info", keys: ["rate_items", "allowance"] },
  { title: "Personal Attachments", keys: ["personal_attachments", "documents"], supplemental: true },
  { title: "Payroll Attachments", keys: ["payroll_attachments"], supplemental: true },
  { title: "Asset", keys: ["asset_bookings", "asset_attachments"], supplemental: true },
] satisfies { title: string; keys: string[]; supplemental?: boolean }[];

export const EMPLOYEE_FORM_FIELD_LABELS: Record<string, string> = {
  employee_code: "Employee ID", full_name: "Full Name (EN)", kh_name: "Khmer Name",
  is_resident: "Resident Status", employee_tax_number: "Tax ID Number", phone: "Primary Phone",
  bank_name: "Disbursement Bank", national_id_number: "National ID / Passport",
  emergency_phone_number: "Emergency Contact Phone", emergency_contact_name: "Emergency Contact Name",
  join_date: "Joining Date", bu_full_name: "Business Unit (BU)", code_bu: "BU Code",
  employment_type: "Employee Type", line_manager: "Supervisor Name", basic_salary: "Salary",
  leave_approval_condition: "Approval Condition", working_hour: "Working Schedule",
  contract_rate: "Salary", contract_rate_after: "Salary After Probation", contract_remark: "Remark",
  contract_effective_date: "Effective Date", contract_end_date: "End Date", apply_working_hours_per_day: "Apply Working Hours Per Day",
  register_nssf: "NSSF Registered", nssf_info: "NSSF Info",
};

export const EMPLOYEE_FORM_RECORD_LABELS: Record<string, Record<string, string>> = {
  bank_accounts: { payment_method: "Disbursement Bank", account_number: "Bank Account Number" },
  identifications: { identification_type: "Identification Type", identification_number: "National ID / Passport", expiration_date: "Expiration Date" },
  emergency_contacts: { contact_person: "Emergency Contact Name", relationship: "Emergency Contact Relationship", phone_number: "Emergency Contact Phone" },
  family_members: { name: "Name", relationship: "Relationship", date_of_birth: "Date of Birth", gender: "Gender", nationality: "Nationality", tax_filing: "Tax Filing", phone_number: "Phone Number", remark: "Remark" },
  education_history: { institue: "Institute", subject: "Subject", degree: "Degree", start_date: "Start Date", end_date: "End Date", remark: "Remark" },
  training_history: { institue: "Institute", subject: "Subject", start_date: "Start Date", end_date: "End Date", remark: "Remark" },
  employment_history: { company_name: "Company Name", start_date: "Start Date", end_date: "End Date", designation: "Position", supervisor_name: "Supervisor Name", supervisor_phone_number: "Supervisor Phone Number", remark: "Remark", rate: "Salary", reason_for_leaving: "Reason for Leaving" },
  achievement_history: { title: "Title", year_awarded: "Year", country: "Country", program_name: "Program / System Name", organizer_name: "Organizer / Issuer", remark: "Remark" },
  nssf_info: { register_nssf: "NSSF Registered", identity_code: "NSSF Number", joining_date: "Joining Date", first_name_latin: "First Name", last_name_latin: "Last Name", first_name_kh: "First Name in Khmer", last_name_kh: "Last Name in Khmer", monthly_wage_type: "Monthly Wage Type", monthly_wage: "Monthly Wage", seniority_pension_fund: "Seniority Pension Fund Payment", remark: "Remark" },
};
