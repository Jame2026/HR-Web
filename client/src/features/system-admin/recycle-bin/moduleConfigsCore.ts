import type { ModuleConfig } from "./types";

export const CORE_MODULES: ModuleConfig[] = [
  {
    table: "branches",
    name: "BU",
    icon: "ri-building-2-line",
    label: (r) => r.name,
    detail: (r) => `BU · ${r.location} · ${r.status}`,
  },
  {
    table: "disciplinary_records",
    name: "Disciplinary",
    icon: "ri-alert-line",
    label: (r) => r.title,
    detail: (r) => `Disciplinary · severity ${r.severity}`,
  },
  {
    table: "documents",
    name: "Documents",
    icon: "ri-folder-line",
    label: (r) => r.title,
    detail: (r) => `Document · ${r.category}`,
  },
  {
    table: "announcements",
    name: "Announcements",
    icon: "ri-megaphone-line",
    label: (r) => r.title,
    detail: (r) => `Announcement · ${r.category}`,
  },
  {
    table: "it_assets",
    name: "IT Assets",
    icon: "ri-computer-line",
    label: (r) => r.name,
    detail: (r) => `IT Asset · ${r.asset_tag || "no tag"}`,
  },
  {
    table: "it_tickets",
    name: "IT Tickets",
    icon: "ri-ticket-line",
    label: (r) => r.title,
    detail: (r) => `IT Ticket · ${r.category}`,
  },
  {
    table: "expense_records",
    name: "Expenses",
    icon: "ri-bank-line",
    label: (r) => `${r.category} — $${Number(r.amount || 0).toLocaleString()}`,
    detail: (r) => r.description || "Expense record",
  },
  {
    table: "job_postings",
    name: "Job Postings",
    icon: "ri-briefcase-line",
    label: (r) => r.title,
    detail: (r) => `Job Posting · ${r.department || "—"}`,
  },
  {
    table: "candidates",
    name: "Candidates",
    icon: "ri-user-search-line",
    label: (r) => r.full_name,
    detail: (r) => `Candidate · ${r.job_postings?.title || "—"} · ${r.stage}`,
  },
  {
    table: "interviews",
    name: "Interviews",
    icon: "ri-calendar-event-line",
    label: (r) => `Interview · ${r.scheduled_at ? new Date(r.scheduled_at).toLocaleString() : "—"}`,
    detail: () => "Scheduled interview",
  },
];
