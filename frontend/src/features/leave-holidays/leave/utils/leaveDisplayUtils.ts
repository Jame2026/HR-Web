/**
 * Display helpers for the leave records screen.
 *
 * Dates and times are formatted in Asia/Phnom_Penh with `Intl` so the table, the
 * cards and exports never depend on the browser timezone.
 */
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
  // A bare database date has no time; anchor it to UTC midnight so the
  // Phnom Penh conversion still lands on the same calendar day.
  const isoDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(text);
  const parsed = new Date(isoDateOnly ? `${text}T00:00:00Z` : text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Removes Khmer-script parentheticals from a leave type name, e.g.
 * "Annual Leave (ការឈប់សម្រាកប្រចាំឆ្នាំ)" -> "Annual Leave".
 */
const KHMER_CHAR = /[ក-៿᧠-᧿]/;

/**
 * Positions of every "(…)" group, found by scanning instead of matching: the
 * optional-space + group regexes backtrack super-linearly on long labels.
 */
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

export function stripKhmerParenthetical(name: string): string {
  const value = name || "";
  let result = "";
  let cursor = 0;
  for (const group of parentheticalGroups(value)) {
    if (!KHMER_CHAR.test(group.content)) continue;
    result += value.slice(cursor, group.start).trimEnd();
    cursor = group.end;
  }
  return (result + value.slice(cursor)).trim();
}

/** The Khmer name stored inside the type label, e.g. "... (ការឈប់សម្រសម្រាកប្រចាំឆ្នាំ)". */
export function extractKhmerName(name?: string | null): string {
  const khmer = parentheticalGroups(name || "").find((group) => KHMER_CHAR.test(group.content));
  return khmer ? khmer.content.trim() : "";
}

export function getLeaveTypeDisplay(leaveType: string): {
  fullName: string;
  code: string;
  periodType: string;
} {
  const norm = (leaveType || "").toLowerCase().trim();
  if (norm.includes("unpaid") || norm === "ul") {
    return { fullName: "Unpaid Leave", code: "UP", periodType: "Daily" };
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

/** DD/MM/YYYY in Asia/Phnom_Penh. */
export function formatDMY(dateStr?: string | null): string {
  const date = parseDateInput(dateStr);
  return date ? dateFormatter.format(date) : "";
}

/** Minutes from midnight as a clock label, e.g. 480 -> "08:00". */
export function formatMinutesOfDay(minutes?: number | null): string {
  if (minutes == null || !Number.isFinite(minutes)) return "";
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minutes)));
  const hours = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mins = String(clamped % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

/** DD/MM/YYYY HH:mm in Asia/Phnom_Penh, e.g. "09/12/2026 10:47". */
export function formatDateTime(dateStr?: string | null): string {
  const date = parseDateInput(dateStr);
  if (!date) return "";
  return `${dateFormatter.format(date)} ${timeFormatter.format(date)}`;
}

/** "1 day", "2 days", "0.5 day" — never "1 Days". */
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

/** "Full day", "Morning", "Afternoon" or the hourly window. */
export function formatLeavePeriod(request: LeavePeriodLike): string {
  if (request.period === "hourly") {
    const start = formatMinutesOfDay(request.start_minute);
    const end = formatMinutesOfDay(request.end_minute);
    return start && end ? `Hourly ${start}–${end}` : "Hourly";
  }
  if (request.period === "half") {
    return request.start_minute != null && request.start_minute >= 12 * 60 ? "Afternoon" : "Morning";
  }
  return "Full day";
}

/** "1 day · Full day" — the duration line under a date. */
export function formatLeaveDurationLine(request: LeavePeriodLike & { days?: number | string | null }): string {
  const duration = formatLeaveDays(request.days);
  return duration ? `${duration} · ${formatLeavePeriod(request)}` : formatLeavePeriod(request);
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

/**
 * Some older rows stored their reason after a second HTML-escape pass, so the
 * list showed "&ldquo;test&rdquo;" instead of test. Decode once on read.
 */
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
/** Single greedy character class keeps this linear; `\s*` before `[^\]]+` backtracked quadratically. */
const REMARK_TAG = /\[Remark:[^\]]*\]/i;

/**
 * Extracts clean reason text and remark text separately.
 * Strips [Remark: ...], [Attachment: ...], [Stage: ...], and [Endorsed ...] tags
 * so remark data is cleanly isolated from the reason column.
 */
export function extractReasonAndRemark(
  reasonStr?: string | null,
  remarkField?: string | null
): {
  cleanReason: string;
  cleanRemark: string;
} {
  const raw = reasonStr || "";

  let extractedRemark = remarkField?.trim() || "";
  const remarkMatch = REMARK_TAG.exec(raw);
  if (remarkMatch && !extractedRemark) {
    extractedRemark = remarkMatch[0].slice(REMARK_TAG_PREFIX.length, -1).trim();
  }

  const cleanReason = decodeHtmlEntities(
    raw
      .replace(/\[Remark:[^\]]+\]/gi, "")
      .replace(/\[Attachment:[^\]]+\]/gi, "")
      .replace(/\[Stage:[^\]]+\]/gi, "")
      .replace(/\[Endorsed[^\]]+\]/gi, "")
      .trim()
  ) || "—";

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

/** Status is always the dot plus its text — never colour alone. */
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

/** True for active, non-pending leave statuses that deduct balances and show on calendars. */
export function isConfirmedLeaveStatus(status?: string | null): boolean {
  const normalized = (status || "").toLowerCase();
  return normalized === "approved" || normalized === "recorded";
}
