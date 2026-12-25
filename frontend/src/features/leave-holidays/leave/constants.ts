import { todayYMD, toYMD } from "@/lib/date";
import type { LeaveFormData } from "./types";

export const LEAVE_TYPE_CONFIG: Record<
  string,
  {
    code: string;
    label: string;
    icon: string;
    bg: string;
    text: string;
    border: string;
    badgeBg: string;
    requiresUpload: boolean;
    defaultDays?: number;
  }
> = {
  annual: {
    code: "AL",
    label: "Annual Leave (AL)",
    icon: "ri-sun-line",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
    badgeBg: "bg-emerald-100 text-emerald-800",
    requiresUpload: false,
    defaultDays: 18,
  },
  sick: {
    code: "SL",
    label: "Sick Leave (SL)",
    icon: "ri-heart-pulse-line",
    bg: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-200",
    badgeBg: "bg-rose-100 text-rose-800",
    requiresUpload: true,
    defaultDays: 7,
  },
  special: {
    code: "SP",
    label: "Special Leave (SP)",
    icon: "ri-star-line",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    badgeBg: "bg-amber-100 text-amber-800",
    requiresUpload: true,
    defaultDays: 7,
  },
  maternity: {
    code: "ML",
    label: "Maternity Leave (ML)",
    icon: "ri-parent-line",
    bg: "bg-pink-50",
    text: "text-pink-700",
    border: "border-pink-200",
    badgeBg: "bg-pink-100 text-pink-800",
    requiresUpload: true,
    defaultDays: 90,
  },
  paternity: {
    code: "PL",
    label: "Paternity Leave",
    icon: "ri-user-heart-line",
    bg: "bg-indigo-50",
    text: "text-indigo-700",
    border: "border-indigo-200",
    badgeBg: "bg-indigo-100 text-indigo-800",
    requiresUpload: true,
    defaultDays: 3,
  },
  unpaid: {
    code: "UL",
    label: "Unpaid Leave",
    icon: "ri-pause-circle-line",
    bg: "bg-muted",
    text: "text-foreground",
    border: "border-border",
    badgeBg: "bg-muted text-foreground",
    requiresUpload: false,
  },
  bereavement: {
    code: "BL",
    label: "Bereavement",
    icon: "ri-empathize-line",
    bg: "bg-purple-50",
    text: "text-purple-700",
    border: "border-purple-200",
    badgeBg: "bg-purple-100 text-purple-800",
    requiresUpload: true,
    defaultDays: 3,
  },
  study: {
    code: "STL",
    label: "Study Leave",
    icon: "ri-book-open-line",
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200",
    badgeBg: "bg-blue-100 text-blue-800",
    requiresUpload: false,
    defaultDays: 5,
  },
};

export const STATUS_CONFIG: Record<
  string,
  { label: string; icon: string; bg: string; text: string; dot: string }
> = {
  pending: {
    label: "Pending Review",
    icon: "ri-time-line",
    bg: "bg-amber-50 text-amber-700 border-amber-200",
    text: "text-amber-700",
    dot: "bg-amber-500",
  },
  approved: {
    label: "Approved",
    icon: "ri-checkbox-circle-line",
    bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    text: "text-emerald-700",
    dot: "bg-emerald-500",
  },
  recorded: {
    label: "Recorded",
    icon: "ri-file-check-line",
    bg: "bg-sky-50 text-sky-700 border-sky-200",
    text: "text-sky-700",
    dot: "bg-[#0284c7]",
  },
  rejected: {
    label: "Rejected",
    icon: "ri-close-circle-line",
    bg: "bg-rose-50 text-rose-700 border-rose-200",
    text: "text-rose-700",
    dot: "bg-rose-500",
  },
  cancelled: {
    label: "Cancelled",
    icon: "ri-indeterminate-circle-line",
    bg: "bg-muted text-foreground border-border",
    text: "text-foreground",
    dot: "bg-gray-400",
  },
};

// Pre-dated to today so a same-day request needs no date entry. A factory, not a
// constant: a module-scope date freezes at page load and goes stale across midnight.
// `todayYMD()` reads the company timezone, matching attendance and the leave APIs.
export const createInitialLeaveForm = (today: string = todayYMD()): LeaveFormData => {
  const seed = today || toYMD(new Date());
  return {
    employee_id: "",
    leave_type: "",
    start_date: seed,
    end_date: seed,
    reason: "",
    remark: "",
    category_law: "",
    attachment_url: null,
    attachment_file: null,
    attachment_files: [],
    attachment_urls: [],
  };
};
