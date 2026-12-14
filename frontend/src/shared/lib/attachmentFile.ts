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

function lastNonEmptySegment(pathOnly: string): string {
  const parts = pathOnly.split("/");
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    if (parts[i]) return parts[i];
  }
  return "";
}

/** The last path segment of a URL, decoded, without a query string. */
export function attachmentName(url?: string | null, fallbackName?: string | null, fallback = "Attachment"): string {
  const explicit = (fallbackName || "").trim();
  if (explicit) return explicit;

  const raw = (url || "").trim();
  if (!raw) return fallback;

  const pathOnly = raw.split(/[?#]/)[0];
  const segment = lastNonEmptySegment(pathOnly);
  if (!segment) return fallback;

  try {
    return decodeURIComponent(segment) || fallback;
  } catch {
    return segment || fallback;
  }
}

function extensionOf(value: string): string {
  const pathOnly = value.split(/[?#]/)[0].trim();
  const match = /\.([a-z0-9]+)$/i.exec(pathOnly);
  return match ? match[1].toLowerCase() : "";
}

export function attachmentExtension(name?: string | null, url?: string | null): string {
  return extensionOf(name || "") || extensionOf(attachmentName(url, null, ""));
}

export function stripStorageIdPrefix(fileName: string): string {
  const stripped = fileName.replace(/^[0-9a-f]{32}_/i, "");
  return stripped || fileName;
}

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

export function isPreviewableKind(kind: AttachmentKind): boolean {
  return kind === "image" || kind === "video" || kind === "audio" || kind === "pdf" || kind === "text";
}

export function isOpenableUrl(url?: string | null): boolean {
  const value = (url || "").trim();
  if (!value || value === "#") return false;
  return /^(https?:|blob:|data:|file:|\/(?!\/))/i.test(value);
}

export type AttachmentUrlResolver = (url: string) => Promise<string>;

let storageUrlResolver: AttachmentUrlResolver | null = null;

export function setAttachmentUrlResolver(resolver: AttachmentUrlResolver | null): void {
  storageUrlResolver = resolver;
}

export function isStorageAttachmentUrl(url?: string | null): boolean {
  const value = (url || "").trim();
  return /^https?:\/\//i.test(value) && /\/(?:avatars|documents|public|private)\//.test(value);
}

export function openAttachment(url?: string | null): void {
  if (!isOpenableUrl(url)) return;
  const raw = (url as string).trim();
  if (!storageUrlResolver || !isStorageAttachmentUrl(raw)) {
    window.open(raw, "_blank", "noopener,noreferrer");
    return;
  }

  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  void storageUrlResolver(raw)
    .then((resolved) => {
      const target = isOpenableUrl(resolved) ? resolved.trim() : raw;
      if (tab) tab.location.replace(target);
      else window.location.assign(target);
    })
    .catch(() => {
      if (tab) tab.location.replace(raw);
      else window.location.assign(raw);
    });
}

export function resolvePreviewUrl(rawUrl?: string | null, signedUrl?: string): string {
  if (!rawUrl) return "";
  if (signedUrl) return signedUrl;
  return isStorageAttachmentUrl(rawUrl) ? "" : rawUrl;
}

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
