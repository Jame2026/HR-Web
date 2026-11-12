export * from "./types/reportRowTypes";

export interface ReportConfig {
  module: string;
  branchId?: string | null;
  dateFrom: string;
  dateTo: string;
  employeeSearch?: string;
  departmentFilter?: string;
  branchFilter?: string;
  recordStatus?: "all" | "active" | "deleted";
}

export interface ModuleItem {
  id: string;
  label: string;
  icon: string;
  color: string;
  desc: string;
}
