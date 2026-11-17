import type { EmployeeFormState } from "../../types";

const keys = ["is_resident", "blood_group", "religion", "home_phone", "office_phone", "telegram_username", "bank_accounts", "identifications", "emergency_contacts", "family_members", "education_history", "training_history", "employment_history", "achievement_history", "head_of_department", "leave_approval_condition", "working_hour", "contract_effective_date", "contract_rate", "contract_rate_after", "contract_remark", "tax_salary", "register_nssf", "nssf_info", "apply_day_in_month", "day_in_month_mode", "day_in_month_value", "apply_working_hours_per_day", "working_hours_per_day_mode", "working_hours_per_day_value", "rate_items"] as const;

export function importExtraFields(form: EmployeeFormState): Partial<EmployeeFormState> {
  return Object.fromEntries(keys.map(key => [key, form[key]]));
}
