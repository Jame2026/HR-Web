/**
 * Removes Khmer-script parentheticals from a leave type name, e.g.
 * "Annual Leave (ការឈប់សម្រាកប្រចាំឆ្នាំ)" -> "Annual Leave".
 */
export function stripKhmerParenthetical(name: string): string {
  return (name || "")
    .replace(/\s*\([^)]*[\u1780-\u17FF][^)]*\)/g, "")
    .replace(/\s*\([^)]*[\u19E0-\u19FF][^)]*\)/g, "")
    .trim();
}

export function getLeaveTypeDisplay(leaveType: string): {
  fullName: string;
  code: string;
  periodType: string;
} {
  const norm = (leaveType || "").toLowerCase().trim();
  if (norm.includes("unpaid") || norm === "ul") {
    return {
      fullName: "Unpaid Leave",
      code: "UP",
      periodType: "Daily",
    };
  }
  if (norm.includes("annual") || norm === "al") {
    return {
      fullName: "Annual Leave",
      code: "AL",
      periodType: "Daily",
    };
  }
  if (norm.includes("sick") || norm === "sl") {
    return {
      fullName: "Sick Leave",
      code: "SL",
      periodType: "Daily",
    };
  }
  if (norm.includes("special") || norm === "sp") {
    return {
      fullName: "Special Leave",
      code: "SP",
      periodType: "Daily",
    };
  }
  if (norm.includes("maternity") || norm === "ml") {
    return {
      fullName: "Maternity Leave",
      code: "ML",
      periodType: "Daily",
    };
  }
  if (norm.includes("paternity") || norm === "pl") {
    return {
      fullName: "Paternity Leave",
      code: "PL",
      periodType: "Daily",
    };
  }
  if (norm.includes("bereavement") || norm === "bl") {
    return {
      fullName: "Bereavement Leave",
      code: "BL",
      periodType: "Daily",
    };
  }
  if (norm.includes("marriage")) {
    return {
      fullName: "Marriage Leave",
      code: "ML",
      periodType: "Daily",
    };
  }
  return {
    fullName: leaveType || "Leave Request",
    code: (leaveType || "LV").slice(0, 2).toUpperCase(),
    periodType: "Daily",
  };
}

export function formatDMY(dateStr?: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Minutes from midnight as a clock label, e.g. 480 -> "08:00".
 *
 * Half-day and hourly leave store the window as minute offsets, so the record list
 * needs this to show which half of the shift was taken.
 */
export function formatMinutesOfDay(minutes?: number | null): string {
  if (minutes == null || !Number.isFinite(minutes)) return "";
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(minutes)));
  const hours = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mins = String(clamped % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

export function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  const hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  const displayH = String(hours % 12 === 0 ? 12 : hours % 12).padStart(2, "0");
  return `${day}/${month}/${year} ${displayH}:${mins} ${ampm}`;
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
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (name[0] || "E").toUpperCase();
}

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
  const remarkMatch = raw.match(/\[Remark:\s*([^\]]+)\]/i);
  if (remarkMatch && !extractedRemark) {
    extractedRemark = remarkMatch[1].trim();
  }

  const cleanReason = raw
    .replace(/\[Remark:[^\]]+\]/gi, "")
    .replace(/\[Attachment:[^\]]+\]/gi, "")
    .replace(/\[Stage:[^\]]+\]/gi, "")
    .replace(/\[Endorsed[^\]]+\]/gi, "")
    .trim() || "—";

  return {
    cleanReason,
    cleanRemark: extractedRemark || "—",
  };
}

