/**
 * Pure rules for the guided Working Outside check-in / check-out flow.
 * Kept free of React and browser APIs so the step gating, file validation and
 * duplicate-submit rules are unit-testable in isolation from the modals.
 */

export type CheckInStep = 1 | 2 | 3;

export interface CapturedLocation {
  lat: number;
  lng: number;
  accuracy: number | null;
  address: string | null;
}

/** What the guided flow collects; step 3 is complete once the file is valid. */
export interface CheckInState {
  location: CapturedLocation | null;
  reason: string;
  attachment: { name: string; type?: string | null; size: number } | null;
}

export const CHECK_IN_STEPS: CheckInStep[] = [1, 2, 3];

/** PDF, DOCX, XLSX, PNG and JPG only — validated by both MIME type and extension. */
export const SUPPORTING_FILE_TYPES = [
  { mime: "application/pdf", ext: "pdf", label: "PDF" },
  { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx", label: "DOCX" },
  { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext: "xlsx", label: "XLSX" },
  { mime: "image/png", ext: "png", label: "PNG" },
  { mime: "image/jpeg", ext: "jpg", label: "JPG" },
] as const;

export const ACCEPTED_FILE_ATTRIBUTE =
  ".pdf,.docx,.xlsx,.png,.jpg,.jpeg,application/pdf," +
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document," +
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/png,image/jpeg";

/** Matches the existing document-upload limit used across HRSystem. */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export const REASON_SUGGESTIONS = ["Client meeting", "Site inspection", "Technical support", "Training"] as const;

/** Longest activity tag kept when a suggestion chip is reused as the reason prefix. */
export const MAX_TAG_LENGTH = 40;

export const MAX_REASON_LENGTH = 2000;

function extensionOf(name: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(name.trim());
  return match ? match[1].toLowerCase() : "";
}

/**
 * Returns an error message for an unusable attachment, or null when the file is acceptable.
 * Empty files are rejected too — a 0-byte upload cannot serve as supporting evidence.
 */
export function validateAttachment(file: { name: string; type?: string | null; size: number } | null | undefined): string | null {
  if (!file) return "Attach a supporting file before continuing.";
  if (file.size > MAX_ATTACHMENT_BYTES) return "The file is larger than 10MB.";
  if (!file.size) return "The selected file is empty.";

  const ext = extensionOf(file.name);
  // "jpeg" is the same format as "jpg"; both are accepted.
  const normalizedExt = ext === "jpeg" ? "jpg" : ext;
  const allowed = SUPPORTING_FILE_TYPES.some((type) => type.ext === normalizedExt || type.mime === (file.type || "").toLowerCase());
  if (!allowed) return "Use a PDF, DOCX, XLSX, PNG or JPG file.";
  return null;
}

export function normalizeReason(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Combines the selected activity chip with the free-text detail, matching the
 * check-in sheet: `Client meeting – spoke to the site manager`. A chip on its
 * own is enough; the detail alone is enough when no chip is selected.
 */
export function composeReason(tag: string, detail: string): string {
  const cleanTag = normalizeReason(tag).slice(0, MAX_TAG_LENGTH);
  const cleanDetail = normalizeReason(detail);
  if (cleanTag && cleanDetail) return `${cleanTag} – ${cleanDetail}`;
  return cleanTag || cleanDetail;
}

export function validateReason(value: string): string | null {
  const reason = normalizeReason(value);
  if (!reason) return "Enter a reason for working outside.";
  if (reason.length > MAX_REASON_LENGTH) return `Keep the reason under ${MAX_REASON_LENGTH} characters.`;
  return null;
}

export function hasValidLocation(location: CapturedLocation | null | undefined): boolean {
  if (!location) return false;
  const { lat, lng } = location;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  // A captured (0, 0) reading is the browser's "no fix" value, not a real place.
  return !(lat === 0 && lng === 0);
}

/** Whether the given step may be completed: GPS, then a reason, then the file. */
export function canCompleteStep(step: CheckInStep, state: CheckInState): boolean {
  if (step === 1) return hasValidLocation(state.location);
  if (step === 2) return validateReason(state.reason) === null;
  return validateAttachment(state.attachment) === null;
}

/** Blocks a second check-in while the first request is still in flight. */
export function canSubmitCheckIn(
  state: CheckInState,
  submitting: boolean,
  alreadyCheckedIn: boolean,
): boolean {
  if (submitting || alreadyCheckedIn) return false;
  return canCompleteStep(1, state) && canCompleteStep(2, state) && canCompleteStep(3, state);
}

export function formatDuration(from: string | Date | null | undefined, to: string | Date | null | undefined): string {
  if (!from || !to) return "—";
  const start = new Date(from).getTime();
  const end = new Date(to).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return "—";
  const totalMinutes = Math.round((end - start) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) return `${minutes}m`;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
}

/** A geolocation failure message the employee can act on. */
export function describeGeoError(error: unknown): string {
  const code = (error as GeolocationPositionError | undefined)?.code;
  if (code === 1) return "Location access was denied. Allow location permission for this site and try again.";
  if (code === 2) return "Your location is unavailable right now. Move somewhere with a clearer signal and try again.";
  if (code === 3) return "Getting your location timed out. Try capturing again.";
  return "Couldn't get your location. Make sure location services are enabled and try again.";
}
