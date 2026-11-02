export interface MissionEmployee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  full_name?: string | null;
  employee_code?: string | null;
  biometric_user_id?: string | null;
  role?: string | null;
  position?: string | null;
  department?: string | null;
  avatar_url?: string | null;
  join_date?: string | null;
  start_date?: string | null;
  reports_to?: string | null;
  line_manager?: string | null;
  branch_id?: string | null;
  status?: string | null;
  basic_salary?: number | string | null;
  contract_rate?: number | string | null;
  contract_rate_currency?: string | null;
  contract_rate_frequency?: string | null;
  tax_method?: string | null;
  contract_type?: string | null;
  employment_type?: string | null;
  site?: string | null;
  branches?: { name: string; location?: string | null } | { name: string; location?: string | null }[] | null;
  work_locations?: { name: string } | { name: string }[] | null;
  email?: string | null;
  phone?: string | null;
  head_of_department_id?: string | null;
}

export const employeeName = (employee: Pick<MissionEmployee, "display_name" | "full_name" | "first_name" | "last_name">) =>
  employee.display_name?.trim() || employee.full_name?.trim() || `${employee.last_name || ""} ${employee.first_name || ""}`.trim();

export const todayYmd = () => new Date().toISOString().slice(0, 10);
