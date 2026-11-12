import { api } from "@/shared/lib/apiClient";
import type { ReportConfig } from "../types";
import { matchesEmployeeFilters, formatDateTime } from "../reportsUtils";
import type { ReportResult } from "./reportTypes";

const reportParams = (config: ReportConfig) => {
  const params = new URLSearchParams();
  if (config.branchId) params.set("branchId", config.branchId);
  if (config.dateFrom) params.set("dateFrom", config.dateFrom);
  if (config.dateTo) params.set("dateTo", config.dateTo);
  params.set("recordStatus", config.recordStatus || "all");
  return params.toString();
};

export const fetchOnboardingReport = async (config: ReportConfig): Promise<ReportResult> => {
  const data = await api.get<any[]>(`/analytics/report-onboarding?${reportParams(config)}`);

  const STAGE_LABELS: Record<string, string> = {
    document: "Document Collection",
    it_setup: "IT & Equipment Setup",
    training: "Training & Orientation",
    complete: "Final Sign-off",
  };

  const mapped = (data || [])
    .map((r: any) => {
      const empName = `${r.employees?.last_name || ""} ${r.employees?.first_name || ""}`.trim();
      const totalDocs = r.onboarding_documents?.length || 0;
      const verifiedDocs = (r.onboarding_documents || []).filter((d: any) => d.status === "complete").length;
      const docProgress = totalDocs > 0 ? `${verifiedDocs}/${totalDocs} verified` : "0 verified";
      const isDeleted = Boolean(r.deleted_at);

      return {
        id: r.id,
        employee: empName || "Unknown Candidate",
        role: r.employees?.role || "—",
        department: r.employees?.department || "—",
        branch: r.employees?.branches?.name || "—",
        stage: STAGE_LABELS[r.stage] || r.stage || "Document Collection",
        status: isDeleted ? "deleted" : (r.status || "pending"),
        verified_docs: docProgress,
        requested_by: r.requested_by || "Admin",
        started_date: r.created_at?.substring(0, 10) || "—",
        deleted_at: r.deleted_at || null,
        deleted_by: r.deleted_by || "—",
        deleted_at_formatted: formatDateTime(r.deleted_at),
      };
    })
    .filter((r) => matchesEmployeeFilters(r, config));

  const cols = ["Employee", "Role", "Department", "Branch", "Stage", "Status", "Verified Docs", "Requested By", "Started Date", "Deleted By", "Deleted Date & Time"];

  const completed = mapped.filter((r) => r.status === "completed").length;
  const approved = mapped.filter((r) => r.status === "approved" || r.status === "in_progress").length;
  const pending = mapped.filter((r) => r.status === "pending").length;
  const deletedCount = mapped.filter((r) => r.status === "deleted" || Boolean(r.deleted_at)).length;

  const summary: Record<string, string | number> = {
    "Total Onboarding": mapped.length,
    "Approved & Active": approved,
    "Completed / Graduated": completed,
    "Pending Approval": pending,
    ...(deletedCount > 0 ? { "Deleted Onboarding": deletedCount } : {}),
  };

  return { rows: mapped, columns: cols, summary };
};

export const fetchOnboardingTasksReport = async (config: ReportConfig): Promise<ReportResult> => {
  const data = await api.get<any[]>(`/analytics/report-onboarding-tasks?${reportParams(config)}`);

  const CATEGORY_LABELS: Record<string, string> = {
    documents: "Documents",
    it_setup: "IT Setup",
    training: "Training",
    general: "General & Culture",
  };

  const mapped = (data || [])
    .map((r: any) => {
      const emp = r.onboarding_requests?.employees;
      const candidateName = emp ? `${emp.last_name || ""} ${emp.first_name || ""}`.trim() : "—";
      const isDone = Boolean(r.completed);
      const isDeleted = Boolean(r.deleted_at);

      return {
        id: r.id,
        task_name: r.task_name,
        candidate: candidateName,
        employee: candidateName,
        department: emp?.department || "—",
        branch: emp?.branches?.name || "—",
        category: CATEGORY_LABELS[r.category] || r.category || "General",
        priority: r.priority || "medium",
        assigned_to: r.assigned_to ? `${r.assigned_to}${r.assigned_to_role ? ` (${r.assigned_to_role})` : ""}` : "Unassigned",
        due_date: r.due_date || "No deadline",
        status: isDeleted ? "deleted" : (isDone ? "completed" : "pending"),
        completed_by: r.completed_by || "—",
        completed_at: r.completed_at ? r.completed_at.substring(0, 10) : "—",
        verified_at: formatDateTime(r.completed_at),
        deleted_at: r.deleted_at || null,
        deleted_by: r.deleted_by || "—",
        deleted_at_formatted: formatDateTime(r.deleted_at),
      };
    })
    .filter((r) => matchesEmployeeFilters(r, config));

  const cols = ["Task Name", "Candidate", "Department", "Branch", "Category", "Priority", "Assigned To", "Due Date", "Status", "Verified By", "Verified Date & Time", "Deleted By", "Deleted Date & Time"];

  const todayStr = new Date().toISOString().substring(0, 10);
  const completedCount = mapped.filter((r) => r.status === "completed").length;
  const pendingCount = mapped.filter((r) => r.status === "pending").length;
  const overdueCount = mapped.filter((r) => r.status === "pending" && r.due_date !== "No deadline" && r.due_date < todayStr).length;
  const deletedCount = mapped.filter((r) => r.status === "deleted" || Boolean(r.deleted_at)).length;

  const summary: Record<string, string | number> = {
    "Total Tasks": mapped.length,
    "Completed / Verified": completedCount,
    "Pending Tasks": pendingCount,
    "Overdue Tasks": overdueCount,
    ...(deletedCount > 0 ? { "Deleted Tasks": deletedCount } : {}),
  };

  return { rows: mapped, columns: cols, summary };
};
