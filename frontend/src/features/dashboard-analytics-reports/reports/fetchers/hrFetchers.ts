import { api } from "@/shared/lib/apiClient";
import type { ReportConfig } from "../types";
import { matchesEmployeeFilters, formatDateTime } from "../reportsUtils";
import type { ReportResult } from "./reportTypes";

const reportParams = (config: ReportConfig) => {
  const params = new URLSearchParams();
  if (config.branchId) params.set("branchId", config.branchId);
  params.set("recordStatus", config.recordStatus || "all");
  if (config.dateFrom) params.set("dateFrom", config.dateFrom);
  if (config.dateTo) params.set("dateTo", config.dateTo);
  params.set("recordStatus", config.recordStatus || "all");
  return params.toString();
};

export const fetchLeaveReport = async (config: ReportConfig): Promise<ReportResult> => {
  const data = await api.get<any[]>(`/analytics/report-leaves?${reportParams(config)}`);

  const mapped = (data || [])
    .map((r: any) => {
      const isDeleted = Boolean(r.deleted_at);
      return {
        id: r.id,
        employee: `${r.employees?.last_name || ""} ${r.employees?.first_name || ""}`.trim(),
        department: r.employees?.department || "—",
        branch: r.employees?.branches?.name || "—",
        leave_type: r.leave_type,
        start_date: r.start_date,
        end_date: r.end_date,
        days: r.days,
        status: isDeleted ? "deleted" : r.status,
        deleted_at: r.deleted_at || null,
        deleted_by: r.deleted_by || "—",
        deleted_at_formatted: formatDateTime(r.deleted_at),
      };
    })
    .filter((r) => matchesEmployeeFilters(r, config));

  const cols = ["Employee", "Department", "Type", "Start Date", "End Date", "Days", "Status", "Deleted By", "Deleted Date & Time"];

  const totalDays = mapped.filter((r) => r.status !== "deleted").reduce((s, r) => s + r.days, 0);
  const approved = mapped.filter((r) => r.status === "approved" || r.status === "recorded").length;
  const pending = mapped.filter((r) => r.status === "pending").length;
  const deletedCount = mapped.filter((r) => r.status === "deleted" || Boolean(r.deleted_at)).length;

  const summary: Record<string, string | number> = {
    "Total Requests": mapped.length,
    "Total Days": totalDays,
    Approved: approved,
    Pending: pending,
    ...(deletedCount > 0 ? { "Deleted Requests": deletedCount } : {}),
  };

  return { rows: mapped, columns: cols, summary };
};

export const fetchPayrollReport = async (config: ReportConfig): Promise<ReportResult> => {
  const data = await api.get<any[]>(`/analytics/report-payroll?${reportParams(config)}`);

  const mapped = (data || [])
    .map((r: any) => {
      const isDeleted = Boolean(r.deleted_at);
      return {
        id: r.id,
        employee: `${r.employees?.last_name || ""} ${r.employees?.first_name || ""}`.trim(),
        department: r.employees?.department || "—",
        branch: r.employees?.branches?.name || "—",
        month: r.month,
        base_salary: r.base_salary,
        bonus: r.bonus,
        deductions: r.deductions,
        net_pay: r.net_pay,
        status: isDeleted ? "deleted" : r.status,
        deleted_at: r.deleted_at || null,
        deleted_by: r.deleted_by || "—",
        deleted_at_formatted: formatDateTime(r.deleted_at),
      };
    })
    .filter((r) => matchesEmployeeFilters(r, config));

  const cols = ["Employee", "Department", "Month", "Base Salary", "Bonus", "Deductions", "Net Pay", "Status", "Deleted By", "Deleted Date & Time"];

  const total = mapped.filter((r) => r.status !== "deleted").reduce((s, r) => s + Number(r.net_pay), 0);
  const paid = mapped.filter((r) => r.status === "paid").length;
  const pending = mapped.filter((r) => r.status === "pending").length;
  const deletedCount = mapped.filter((r) => r.status === "deleted" || Boolean(r.deleted_at)).length;

  const summary: Record<string, string | number> = {
    "Total Records": mapped.length,
    "Total Net Pay": `$${total.toLocaleString()}`,
    Paid: paid,
    Pending: pending,
    ...(deletedCount > 0 ? { "Deleted Records": deletedCount } : {}),
  };

  return { rows: mapped, columns: cols, summary };
};

export const fetchHeadcountReport = async (config: ReportConfig): Promise<ReportResult> => {
  const params = new URLSearchParams();
  if (config.branchId) params.set("branchId", config.branchId);
  const emps = await api.get<any[]>(`/analytics/report-headcount?${params.toString()}`);

  const map: Record<string, any> = {};
  emps.forEach((e: any) => {
    const key = `${e.branches?.name || "Unassigned"}||${e.department || "General"}`;
    if (!map[key]) map[key] = {
      branch: e.branches?.name || "Unassigned",
      department: e.department || "General",
      employee_count: 0,
      active: 0,
      onboarding: 0,
      deleted_count: 0,
    };
    map[key].employee_count++;
    if (e.deleted_at || e.status === "inactive" || e.status === "terminated") {
      map[key].deleted_count++;
    } else if (e.status === "active") {
      map[key].active++;
    } else if (e.status === "onboarding") {
      map[key].onboarding++;
    }
  });

  const mapped = Object.values(map)
    .filter((r) => (!config.departmentFilter || r.department === config.departmentFilter) && (!config.branchFilter || r.branch === config.branchFilter))
    .sort((a, b) => b.employee_count - a.employee_count);

  const cols = ["Branch", "Department", "Total Headcount", "Active", "Onboarding", "Deleted / Inactive"];

  const total = mapped.reduce((s, r) => s + r.employee_count, 0);
  const activeTotal = mapped.reduce((s, r) => s + r.active, 0);
  const deletedTotal = mapped.reduce((s, r) => s + r.deleted_count, 0);

  const summary: Record<string, string | number> = {
    "Total Employees": total,
    "Active Staff": activeTotal,
    "Deleted / Inactive": deletedTotal,
    Branches: new Set(mapped.map((r) => r.branch)).size,
    Departments: new Set(mapped.map((r) => r.department)).size,
  };

  return { rows: mapped, columns: cols, summary };
};
