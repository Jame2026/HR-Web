/**
 * File-type rules shared by every attachment list.
 *
 * Kept free of React and of `@/` aliases so plain Node tests can import this
 * module directly, the same way the attendance rule modules are tested.
 */

export type AttachmentKind =
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "word"
  | "excel"
  | "powerpoint"
  | "archive"
  | "text"
  | "file";

const EXTENSION_KINDS: Record<string, AttachmentKind> = {
  jpg: "image",
  jpeg: "image",
  png: "image",
  gif: "image",
  webp: "image",
  bmp: "image",
  svg: "image",
  heic: "image",
  heif: "image",
  avif: "image",
  mp4: "video",
  mov: "video",
  webm: "video",
  avi: "video",
  m4v: "video",
  mkv: "video",
  mp3: "audio",
  wav: "audio",
  m4a: "audio",
  ogg: "audio",
  pdf: "pdf",
  doc: "word",
  docx: "word",
  rtf: "word",
  odt: "word",
  xls: "excel",
  xlsx: "excel",
  csv: "excel",
  ods: "excel",
  ppt: "powerpoint",
  pptx: "powerpoint",
  odp: "powerpoint",
  zip: "archive",
  rar: "archive",
  "7z": "archive",
  tar: "archive",
  gz: "archive",
  txt: "text",
  log: "text",
  md: "text",
  json: "text",
  xml: "text",
};

const MIME_KINDS: Array<[string, AttachmentKind]> = [
  ["image/", "image"],
  ["video/", "video"],
  ["audio/", "audio"],
  ["application/pdf", "pdf"],
  ["application/msword", "word"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml", "word"],
  ["application/vnd.ms-excel", "excel"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml", "excel"],
  ["application/vnd.ms-powerpoint", "powerpoint"],
  ["application/vnd.openxmlformats-officedocument.presentationml", "powerpoint"],
  ["application/zip", "archive"],
  ["application/x-zip", "archive"],
  ["application/x-rar", "archive"],
  ["application/x-7z", "archive"],
  ["text/", "text"],
];

/** The last path segment of a URL, decoded, without a query string. */
export function attachmentName(url?: string | null, fallbackName?: string | null, fallback = "Attachment"): string {
  const explicit = (fallbackName || "").trim();
  if (explicit) return explicit;

  const raw = (url || "").trim();
  if (!raw) return fallback;

  const pathOnly = raw.split(/[?#]/)[0];
  const segment = pathOnly.split("/").filter(Boolean).pop() || "";
  if (!segment) return fallback;

  try {
    return decodeURIComponent(segment) || fallback;
  } catch {
    return segment || fallback;
  }
}

/** The lower-case extension of a name or URL, without the dot. */
export function attachmentExtension(name?: string | null, url?: string | null): string {
  const candidate = (name || "").trim() || attachmentName(url, null, "");
  const pathOnly = candidate.split(/[?#]/)[0];
  const match = pathOnly.match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toLowerCase() : "";
}

/**
 * Classify a file. The MIME type wins when it is specific, because a stored
 * name can be generic ("download") while the upload recorded a real type;
 * otherwise the extension decides.
 */
export function attachmentKind(
  name?: string | null,
  type?: string | null,
  url?: string | null,
): AttachmentKind {
  const mime = (type || "").toLowerCase().trim();
  if (mime && mime !== "application/octet-stream") {
    for (const [prefix, kind] of MIME_KINDS) {
      if (mime.startsWith(prefix)) return kind;
    }
  }

  const ext = attachmentExtension(name, url);
  return EXTENSION_KINDS[ext] ?? "file";
}

/**
 * Whether a browser can render this file inline in a new tab. Anything false
 * still opens, but the browser downloads it instead of previewing it, so the
 * UI labels the action accordingly.
 */
export function isPreviewableKind(kind: AttachmentKind): boolean {
  return kind === "image" || kind === "video" || kind === "audio" || kind === "pdf" || kind === "text";
}

/** True for URLs a new tab can actually open (an in-page "#" anchor cannot). */
export function isOpenableUrl(url?: string | null): boolean {
  const value = (url || "").trim();
  if (!value || value === "#") return false;
  return /^(https?:|blob:|data:|file:|\/(?!\/))/i.test(value);
}

/**
 * Opens a stored file in a new tab. Every kind works: the browser previews what
 * it can render and downloads the rest, which is why the row labels the action
 * from `isPreviewableKind` rather than assuming a photo.
 */
export function openAttachment(url?: string | null): void {
  if (!isOpenableUrl(url)) return;
  window.open(url as string, "_blank", "noopener,noreferrer");
}

/**
 * `bytes` → "247 KB". Returns "" for a missing or non-finite value so the row
 * simply omits the line instead of printing "0 B" for an unknown size.
 */
export function formatAttachmentSize(bytes?: number | null): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
}
