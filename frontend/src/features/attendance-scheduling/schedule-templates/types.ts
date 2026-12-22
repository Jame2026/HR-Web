export interface ScheduleTemplateDayAssignment {
  mon: string;
  tue: string;
  wed: string;
  thu: string;
  fri: string;
  sat: string;
  sun: string;
}

export interface ScheduleTemplateAssignmentPeriod {
  employee_id: string;
  effective_from: string;
  effective_to: string | null;
}

export interface ScheduleTemplate {
  id: string;
  title: string;
  site_id?: string;
  site_name?: string;
  days: ScheduleTemplateDayAssignment;
  day_off_weekend?: number;
  working_days?: number;
  total_employee: number;
  assigned_employee_ids: string[];
  assignment_periods?: ScheduleTemplateAssignmentPeriod[];
  effective_from?: string;
  effective_to?: string | null;
  remark?: string;
  status: "Active" | "Disabled";
  created_at?: string;
}


