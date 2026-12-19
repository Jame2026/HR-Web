import type { AvailableShiftItem } from "./types";
import type { ScheduleTemplate } from "../schedule-templates/types";

export function formatTime12(timeStr?: string | null): string {
  if (!timeStr) return "";
  const parts = timeStr.split(":");
  if (parts.length < 2) return timeStr;
  const h = parseInt(parts[0], 10);
  const m = parts[1];
  const ampm = h >= 12 ? "PM" : "AM";
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${String(displayH).padStart(2, "0")}:${m} ${ampm}`;
}

export function deriveShiftCode(
  name?: string | null,
  explicitCode?: string | null,
  startTime?: string | null,
  endTime?: string | null
): string {
  if (explicitCode?.trim()) {
    return explicitCode.trim().toUpperCase();
  }

  const trimmed = (name || "").trim();
  const firstWord = trimmed.split(/[\s\-&_()]+/)[0];

  // Specific common abbreviations
  if (/^Day/i.test(trimmed)) return "DAY";
  if (/^Evening/i.test(trimmed)) return "EVE";
  if (/^Morning/i.test(trimmed)) return "MORN";
  if (/^Weekend/i.test(trimmed)) return "WKND";
  if (/^Full/i.test(trimmed)) return "FULL";
  if (/^Developer/i.test(trimmed)) return "DEV";
  if (/^testing/i.test(trimmed)) return "TEST";

  if (firstWord && /^[A-Za-z0-9]{2,6}$/.test(firstWord)) {
    return firstWord.toUpperCase();
  }

  if (startTime && endTime) {
    const sH = startTime.slice(0, 2);
    const eH = endTime.slice(0, 2);
    const code = `${sH}${eH}`;
    return code === "0817" ? "DAY" : code;
  }

  return trimmed ? trimmed.slice(0, 4).toUpperCase() : "SHIFT";
}

export function parseShiftNotes(notes?: unknown): Record<string, any> {
  if (!notes) return {};
  if (typeof notes === "object") return notes as Record<string, any>;
  if (typeof notes !== "string" || !notes.trim().startsWith("{")) return {};
  try {
    const parsed = JSON.parse(notes);
    return parsed && typeof parsed === "object" ? parsed as Record<string, any> : {};
  } catch {
    return {};
  }
}

/** Real shift definitions carry an explicit code; legacy dated calendar rows do not. */
export function isShiftDefinition(shift: any): boolean {
  if (!shift || typeof shift !== "object" || !shift.id) return false;
  const meta = parseShiftNotes(shift.notes);
  const explicitCode = meta.code || shift.code;
  return typeof explicitCode === "string" && explicitCode.trim().length > 0;
}

export function resolveShiftCode(shift: any): string {
  const meta = parseShiftNotes(shift?.notes);
  return deriveShiftCode(shift?.name, meta.code || shift?.code, shift?.start_time, shift?.end_time);
}

function indexTemplateTitles(templates: readonly ScheduleTemplate[]) {
  const titles = new Map<string, Set<string>>();
  for (const template of templates) {
    const title = template.title?.trim();
    if (!title || template.status === "Disabled" || !template.days) continue;
    for (const value of Object.values(template.days)) {
      if (typeof value !== "string") continue;
      const key = value.trim().toLowerCase();
      if (!key || key === "off") continue;
      const names = titles.get(key) ?? new Set<string>();
      names.add(title);
      titles.set(key, names);
    }
  }
  return titles;
}

export function buildAvailableShiftList(rawShifts: any[] = [], templates: readonly ScheduleTemplate[] = []): AvailableShiftItem[] {
  const titles = indexTemplateTitles(templates);
  const list: AvailableShiftItem[] = [];
  const seenCodes = new Set<string>();

  rawShifts.forEach((s) => {
    if (!isShiftDefinition(s) || s.deleted_at || s.status === "Disabled") return;

    const meta = parseShiftNotes(s.notes);
    const code = resolveShiftCode(s);
    if (!code || code === "OFF" || seenCodes.has(code)) return;
    seenCodes.add(code);

    const timeStart = formatTime12(s.start_time);
    const timeEnd = formatTime12(s.end_time);
    const timeDisplay = meta.time_display || s.time_display || (timeStart && timeEnd ? `${timeStart} - ${timeEnd}` : "Flexible");
    const cleanName = s.name?.replace(/^\(.*?\)\s*/, "").trim() || "Shift";

    const names = [code, s.id, s.name, cleanName]
      .filter(Boolean)
      .flatMap(key => Array.from(titles.get(key.trim().toLowerCase()) ?? []));
    const templateNames = [...new Set(names)].join(", ");
    list.push({
      id: s.id,
      code,
      name: cleanName,
      templateNames,
      label: `${code} - ${timeDisplay} (${cleanName}) ${templateNames}`.trim(),
      timeDisplay,
      startTime: s.start_time,
      endTime: s.end_time,
      color: s.color || meta.color || "#2563EB",
      isOff: false,
    });
  });

  return list.sort((a, b) => a.code.localeCompare(b.code));
}
