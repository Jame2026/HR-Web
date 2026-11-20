export interface Branch {
  id: string;
  name: string;
}

export interface Employee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  full_name?: string | null;
  kh_name?: string | null;
  department: string;
  role: string;
  position?: string | null;
  employee_level?: string | null;
  avatar_url: string | null;
  branch_id?: string | null;
  employee_id?: string | null;
  branches?: { id?: string; name?: string } | null;
}

export type DisciplinarySeverity = "low" | "medium" | "high" | "critical";
export type DisciplinaryType =
  | "verbal_warning"
  | "written_warning"
  | "first_written_warning"
  | "second_written_warning"
  | "final_warning"
  | "pip"
  | "show_cause"
  | "incident"
  | "suspension"
  | "termination"
  | string;

export interface DisciplinaryRecord {
  id: string;
  employee_id: string;
  type: string;
  title: string;
  description: string | null;
  severity: DisciplinarySeverity;
  status: "open" | "in_progress" | "resolved" | "escalated" | "closed" | "voided" | "void" | string;
  incident_date: string | null;
  follow_up_date: string | null;
  resolved_at: string | null;
  created_by: string;
  witnesses: string | null;
  action_taken: string | null;
  pip_start_date: string | null;
  pip_end_date: string | null;
  pip_goals: string | null;
  notes?: string | null;
  branch_id?: string | null;
  is_admin_scope?: boolean;
  created_at: string;
  employees?: Employee;
  branches?: { id?: string; name: string } | null;

  // Dedicated Warning Management Fields
  warning_type?: string | null;
  warning_date?: string | null;
  action_to_take?: string | null;
  employee_promise?: string | null;
  remark?: string | null;
  document_url?: string | null;
  document_name?: string | null;
}

export interface NewRecord {
  id?: string;
  employee_id: string;
  type: string;
  title: string;
  description: string;
  severity: DisciplinarySeverity;
  status: "open" | "in_progress" | "resolved" | "escalated" | "closed" | "voided" | "void" | string;
  incident_date: string;
  follow_up_date: string;
  witnesses: string;
  action_taken: string;
  pip_start_date: string;
  pip_end_date: string;
  pip_goals: string;
  notes?: string | null;
  branch_id?: string;
  is_admin_scope?: boolean;

  // Dedicated Warning Management Fields
  warning_type?: string;
  warning_date?: string;
  action_to_take?: string;
  employee_promise?: string;
  remark?: string;
  document_url?: string;
  document_name?: string;
  document_file?: File | null;
}

export type DisciplinaryTabKey = "all" | "warnings" | "open" | "pip" | "critical" | "resolved";
export type ViewMode = "cards" | "table";

export const isOverdueRecord = (r: Pick<DisciplinaryRecord, "follow_up_date" | "status">) =>
  !!r.follow_up_date &&
  r.status !== "resolved" &&
  r.status !== "closed" &&
  new Date(r.follow_up_date + "T00:00:00") < new Date();

export const INITIAL_NEW_RECORD: NewRecord = {
  employee_id: "",
  type: "verbal_warning",
  title: "",
  description: "",
  severity: "medium",
  status: "open",
  incident_date: new Date().toISOString().split("T")[0],
  follow_up_date: "",
  witnesses: "",
  action_taken: "",
  pip_start_date: "",
  pip_end_date: "",
  pip_goals: "",
  warning_type: "first_written_warning",
  warning_date: new Date().toISOString().split("T")[0],
  action_to_take: "",
  employee_promise: "",
  remark: "",
  document_url: "",
  document_name: "",
  document_file: null,
};
