export interface ScheduleTemplateDayAssignment {
  mon: string;
  tue: string;
  wed: string;
  thu: string;
  fri: string;
  sat: string;
  sun: string;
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
  remark?: string;
  status: "Active" | "Disabled";
  created_at?: string;
}


