
const TIME_ZONE = "Asia/Phnom_Penh";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

function parseDateInput(value?: string | null): Date | null {
  if (!value) return null;
  const text = String(value).trim();
  if (!text) return null;
  const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(text);
  const parsed = new Date(isoDateOnly ? `${text}T00:00:00Z` : text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
const KHMER_CHAR = /[ក-៿᧠-᧿]/;

function parentheticalGroups(value: string): Array<{ start: number; end: number; content: string }> {
  const groups: Array<{ start: number; end: number; content: string }> = [];
  let index = 0;
  while (index < value.length) {
    const start = value.indexOf("(", index);
    if (start === -1) break;
    const close = value.indexOf(")", start + 1);
    if (close === -1) break;
    groups.push({ start, end: close + 1, content: value.slice(start + 1, close) });
    index = close + 1;
  }
  return groups;
}

export function stripKhmerParenthetical(name = ""): string {
  let result = "";
  let cursor = 0;
  for (const group of parentheticalGroups(name)) {
    if (!KHMER_CHAR.test(group.content)) continue;
    result += name.slice(cursor, group.start).trimEnd();
    cursor = group.end;
  }
  return (result + name.slice(cursor)).trim();
}

export function extractKhmerName(name?: string | null): string {
  const khmer = parentheticalGroups(name || "").find((group) => KHMER_CHAR.test(group.content));
  return khmer ? khmer.content.trim() : "";
}

export function getLeaveTypeDisplay(leaveType = ""): {
  fullName: string;
  code: string;
  periodType: string;
} {
  const norm = leaveType.toLowerCase().trim();
  if (norm.includes("unpaid") || norm === "ul") {
    return { fullName: "Unpaid Leave", code: "UL", periodType: "Daily" };
  }
  if (norm.includes("compensat") || norm === "cl") {
    return { fullName: "Compensatory Leave", code: "CL", periodType: "Daily" };
  }
  if (norm.includes("annual") || norm === "al") {
    return { fullName: "Annual Leave", code: "AL", periodType: "Daily" };
  }
  if (norm.includes("sick") || norm === "sl") {
    return { fullName: "Sick Leave", code: "SL", periodType: "Daily" };
  }
  if (norm.includes("special") || norm === "sp") {
    return { fullName: "Special Leave", code: "SP", periodType: "Daily" };
  }
  if (norm.includes("maternity") || norm === "ml") {
    return { fullName: "Maternity Leave", code: "ML", periodType: "Daily" };
  }
  if (norm.includes("paternity") || norm === "pl") {
    return { fullName: "Paternity Leave", code: "PL", periodType: "Daily" };
  }
  if (norm.includes("bereavement") || norm === "bl") {
    return { fullName: "Bereavement Leave", code: "BL", periodType: "Daily" };
  }
  if (norm.includes("marriage")) {
    return { fullName: "Marriage Leave", code: "ML", periodType: "Daily" };
  }
  return {
    fullName: leaveType || "Leave Request",
    code: (leaveType || "LV").slice(0, 2).toUpperCase(),
    periodType: "Daily",
  };
}

export function formatDMY(dateStr?: string | null): string {
  const date = parseDateInput(dateStr);
  return date ? dateFormatter.format(date) : "";
}

export function formatMinutesOfDay(minutes?: number | null): string {
  if (minutes == null || !Number.isFinite(minutes)) return "";
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minutes)));
  const hours = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mins = String(clamped % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

export function formatDateTime(dateStr?: string | null): string {
  const date = parseDateInput(dateStr);
  if (!date) return "";
  return `${dateFormatter.format(date)} ${timeFormatter.format(date)}`;
}

export function formatLeaveDays(days?: number | string | null): string {
  const value = Number(days);
  if (!Number.isFinite(value)) return "";
  const rounded = Math.round(value * 100) / 100;
  return `${rounded} ${rounded === 1 ? "day" : "days"}`;
}

export interface LeavePeriodLike {
  period?: string | null;
  start_minute?: number | null;
  end_minute?: number | null;
}

export function formatClockTime(minutes?: number | null): string {
  if (minutes == null || !Number.isFinite(minutes)) return "";
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minutes)));
  const hour24 = Math.floor(clamped / 60) % 24;
  const mins = String(clamped % 60).padStart(2, "0");
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${mins} ${hour24 >= 12 ? "PM" : "AM"}`;
}

export function formatLeaveTimeRange(request: LeavePeriodLike): string {
  const start = formatClockTime(request.start_minute);
  const end = formatClockTime(request.end_minute);
  return start && end ? `${start} - ${end}` : "";
}

export function formatLeavePeriod(request: LeavePeriodLike): string {
  const range = formatLeaveTimeRange(request);
  if (request.period === "hourly") {
    return range ? `Hourly ${range}` : "Hourly";
  }
  if (request.period === "half") {
    return range ? `Half day ${range}` : "Half day";
  }
  return "Full day";
}

export function formatLeaveDurationLine(request: LeavePeriodLike & { days?: number | string | null }): string {
  const duration = formatLeaveDays(request.days);
  return duration ? `${duration} · ${formatLeavePeriod(request)}` : formatLeavePeriod(request);
}

export function formatLeaveApproverNames(request: {
  approvers?: Array<{ name?: string | null }> | null;
  approval_approver_names?: string[] | null;
  approved_by?: string | null;
}): string {
  const seen = new Set<string>();
  const names: string[] = [];
  const add = (raw?: string | null) => {
    const trimmed = raw?.trim();
    if (!trimmed || trimmed === "—" || seen.has(trimmed)) return;
    seen.add(trimmed);
    names.push(trimmed);
  };

  if (request.approvers && request.approvers.length > 0) {
    for (const approver of [...request.approvers].reverse()) add(approver.name);
  }
  if (names.length === 0 && request.approval_approver_names && request.approval_approver_names.length > 0) {
    for (const name of request.approval_approver_names) add(name);
  }
  if (names.length === 0) add(request.approved_by);

  return names.join(", ");
}

export function formatLeaveApprovalLine(
  request: Parameters<typeof formatLeaveApproverNames>[0] & {
    status?: string | null;
    approval_waiting_names?: string[] | null;
  },
  translate: (text: string, values?: Record<string, unknown>) => string
): string {
  const waiting = request.approval_waiting_names ?? [];
  if (request.status?.toLowerCase() !== "pending" || waiting.length === 0) {
    return formatLeaveApproverNames(request);
  }
  const approved = formatLeaveApproverNames({ approvers: request.approvers });
  const waitingText = translate("Waiting for {{name}}", { name: waiting.join(", ") });
  return approved ? `${approved}, ${waitingText}` : waitingText;
}

export function getLeaveEmployeeName(emp?: {
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  full_name?: string | null;
} | null): string {
  if (!emp) return "Employee";
  return (
    emp.display_name?.trim() ||
    emp.full_name?.trim() ||
    `${emp.last_name || ""} ${emp.first_name || ""}`.trim() ||
    "Employee"
  );
}

export function getLeaveEmployeeInitials(emp?: {
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  full_name?: string | null;
} | null): string {
  if (!emp) return "E";
  const name = getLeaveEmployeeName(emp);
  const parts = name.split(/\s+/).filter(Boolean);
  const first = parts[0] || "";
  const last = parts.at(-1) || "";
  if (parts.length >= 2) return `${first[0]}${last[0]}`.toUpperCase();
  return (name[0] || "E").toUpperCase();
}

const HTML_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ldquo: "\u201C",
  rdquo: "\u201D",
  lsquo: "\u2018",
  rsquo: "\u2019",
  hellip: "\u2026",
};

export function decodeHtmlEntities(value?: string | null): string {
  if (!value) return value ?? "";
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith("#")) {
      const code = entity[1]?.toLowerCase() === "x"
        ? Number.parseInt(entity.slice(2), 16)
        : Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return HTML_ENTITIES[entity] ?? match;
  });
}

const REMARK_TAG_PREFIX = "[Remark:";
const REMARK_TAG = /\[Remark:[^\]]*\]/i;

export function extractReasonAndRemark(
  reasonStr: string | null = "",
  remarkField?: string | null
): {
  cleanReason: string;
  cleanRemark: string;
} {
  const raw = reasonStr ?? "";

  let extractedRemark = remarkField?.trim() || "";
  const remarkMatch = REMARK_TAG.exec(raw);
  if (remarkMatch && !extractedRemark) {
    extractedRemark = remarkMatch[0].slice(REMARK_TAG_PREFIX.length, -1).trim();
  }

  const category = /\[Category:([^\]]+)\]/i
    .exec(raw)?.[1]
    .replace(/\(Labour Law Art\.[^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const body = decodeHtmlEntities(
    raw
      .replace(/\[Category:[^\]]+\]/gi, "")
      .replace(/\[Approval Condition:[^\]]+\]/gi, "")
      .replace(/\[Remark:[^\]]+\]/gi, "")
      .replace(/\[Attachment:[^\]]+\]/gi, "")
      .replace(/\[Stage:[^\]]+\]/gi, "")
      .replace(/\[Endorsed[^\]]+\]/gi, "")
      .trim()
  );
  const cleanReason = (category ? (body ? `${category}: ${body}` : category) : body) || "—";

  return {
    cleanReason,
    cleanRemark: decodeHtmlEntities(extractedRemark) || "—",
  };
}

export interface LeaveStatusStyle {
  dot: string;
  text: string;
  label: string;
}

export const LEAVE_STATUS_STYLE: Record<string, LeaveStatusStyle> = {
  approved: { dot: "bg-[#16A34A]", text: "text-[#15803D]", label: "Approved" },
  recorded: { dot: "bg-[#0284C7]", text: "text-[#0369A1]", label: "Recorded" },
  pending: { dot: "bg-[#D97706]", text: "text-[#B45309]", label: "Pending" },
  rejected: { dot: "bg-[#DC2626]", text: "text-[#B91C1C]", label: "Rejected" },
  cancelled: { dot: "bg-[#94A3B8]", text: "text-[#64748B]", label: "Cancelled" },
};

export function leaveStatusStyle(status?: string | null): LeaveStatusStyle {
  return LEAVE_STATUS_STYLE[(status || "").toLowerCase()] ?? LEAVE_STATUS_STYLE.pending;
}

export function canDeleteLeaveRequest(
  status: string | null | undefined,
  access: { isSuperAdmin?: boolean; isBranchAdmin?: boolean; isOwn: boolean }
): boolean {
  if (access.isSuperAdmin) return true;
  if (access.isOwn) return (status ?? "").toLowerCase() === "pending";
  return Boolean(access.isBranchAdmin) && !isConfirmedLeaveStatus(status);
}

export function isConfirmedLeaveStatus(status: string | null = ""): boolean {
  const normalized = (status ?? "").toLowerCase();
  return normalized === "approved" || normalized === "recorded";
}
