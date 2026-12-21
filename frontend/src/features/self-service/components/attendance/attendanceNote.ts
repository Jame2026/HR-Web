/**
 * Turns an `attendance_records.notes` value into the parts an employee should see.
 *
 * The backend reuses that column for two very different things: the reason a
 * person typed, and an audit trail it appends itself (`[Outside session 12]
 * Check-in 09:12`, `[Work location] Outside`, `Auto checkout at …`). Only the
 * typed copy belongs on screen, so the audit markers are stripped here.
 */

/** `Late check-in reason: traffic` — written by useClockInOutActions. */
const LATE_REASON_RE = /^late\s*(?:check-?in)?\s*reason\s*:\s*/i;
/** `Early checkout reason: school run` — written by self-attendance.service.ts. */
const EARLY_REASON_RE = /^(?:early\s*(?:check-?out|leave)\s*reason|early checkout reason)\s*:\s*/i;
/** `Outside checkout reason: field visit` — written by self-attendance.service.ts. */
const OUTSIDE_CHECKOUT_REASON_RE = /^outside checkout reason\s*:\s*/i;

/** Audit markers that occupy a whole line. */
const TECHNICAL_LINE_RE =
  /^(?:\[(?:work|checkout) location\]|\[outside session\b|outside (?:session|checkout|work)\b|auto checkout at\b|zkteco\b)/i;

/**
 * The same markers when they trail a written reason on one line. The bracketed
 * form consumes its closing bracket so no `[` fragment survives the split.
 */
const TECHNICAL_INLINE_RE =
  /\s*(?:\[(?:work|checkout) location\]|\[outside session[^\]]*\]|outside (?:session|work)\b|outside checkout (?:location|evidence|attachment)\b|auto checkout at\b)/i;

/** A leftover is only real copy if it contains a letter or a digit. */
const HAS_CONTENT_RE = /[\p{L}\p{N}]/u;

function cleanText(value: string) {
  const head = value.split(TECHNICAL_INLINE_RE)[0].replace(/\s+/g, " ").trim();
  return HAS_CONTENT_RE.test(head) ? head : "";
}

const TIME_REQUEST_NOTE_RE = /\[time request\][^|\n]*(?:\|\s*punches:\s*[^|\n]*)?(?:\|\s*reason:\s*([^|\n]+))?/gi;

function extractTimeRequestLine(text: string): { handled: boolean; reason: string } {
  if (!/\[time request\]/i.test(text)) return { handled: false, reason: text };
  const reasons: string[] = [];
  for (const match of text.matchAll(TIME_REQUEST_NOTE_RE)) {
    const cleaned = cleanText(match[1] ?? "");
    if (cleaned) reasons.push(cleaned);
  }
  const remainder = text.replaceAll(TIME_REQUEST_NOTE_RE, "").replaceAll(/\s*\|\s*/g, " ").trim();
  const extra = remainder ? cleanText(remainder) : "";
  if (extra) reasons.push(extra);
  return { handled: true, reason: reasons.join(" · ") };
}

export interface AttendanceNoteParts {
  late: string | null;
  early: string | null;
  /** Reason from the same-day Working Outside session, when the notes carry none. */
  outside?: string | null;
  note: string | null;
}

/**
 * Keeps only the reasons an employee typed, so a record reads like
 * "Late reason: traffic". Returns null when there is nothing worth showing.
 */
export function parseAttendanceNote(
  raw: string | null,
  isLate: boolean,
  explicit?: { lateReason?: string | null; earlyReason?: string | null; outsideReason?: string | null },
): AttendanceNoteParts | null {
  const parts: AttendanceNoteParts = { late: null, early: null, outside: null, note: null };
  const loose: string[] = [];

  for (const line of (raw ?? "").split(/\r?\n/)) {
    const text = line.replace(/\s+/g, " ").trim();
    if (!text) continue;

    const late = text.match(LATE_REASON_RE);
    if (late) {
      parts.late = cleanText(text.slice(late[0].length)) || null;
      continue;
    }

    const early = text.match(EARLY_REASON_RE);
    if (early) {
      parts.early = cleanText(text.slice(early[0].length)) || null;
      continue;
    }

    const outside = text.match(OUTSIDE_CHECKOUT_REASON_RE);
    if (outside) {
      const reason = cleanText(text.slice(outside[0].length));
      if (reason) loose.push(reason);
      continue;
    }

    if (TECHNICAL_LINE_RE.test(text)) continue;

    const timeRequest = extractTimeRequestLine(text);
    if (timeRequest.handled) {
      if (timeRequest.reason) loose.push(timeRequest.reason);
      continue;
    }

    const free = cleanText(text);
    if (free) loose.push(free);
  }

  // An unlabeled reason written at check-in belongs to the late reason when the record is late.
  if (isLate && !parts.late) parts.late = loose.shift() ?? null;
  if (loose.length) parts.note = loose.join(" · ") || null;

  // The dedicated columns are authoritative when they hold something: they are
  // what the reason rule writes now, and they survive note-format changes.
  const lateColumn = explicit?.lateReason?.trim();
  const earlyColumn = explicit?.earlyReason?.trim();
  if (lateColumn) parts.late = cleanText(lateColumn) || lateColumn;
  if (earlyColumn) parts.early = cleanText(earlyColumn) || earlyColumn;

  // The Working Outside reason lives on the outside session, not in these notes;
  // the caller passes it in and it shows only when the notes carry no typed reason.
  const outsideColumn = explicit?.outsideReason?.trim();
  if (outsideColumn && !parts.late && !parts.early && !parts.note) parts.outside = outsideColumn;

  return parts.late || parts.early || parts.outside || parts.note ? parts : null;
}
