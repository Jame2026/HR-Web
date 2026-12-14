import {
  attachmentExtension,
  attachmentKind,
  attachmentName,
  stripStorageIdPrefix,
} from "../../shared/lib/attachmentFile.ts";

export interface OutsideMediaItem {
  url: string;
  name: string;
  type: "image" | "video" | "file";
  mimeType?: string | null;
}

export interface OutsideMediaRecordLike {
  work_image_url?: string | null;
  work_check_out_image_url?: string | null;
  work_media_urls?: unknown;
  work_check_out_media_urls?: unknown;
}

const PLACEHOLDER_NAMES = new Set(["media attachment", "attachment", "file"]);

function fallbackLabel(kind: ReturnType<typeof attachmentKind>, phase: "in" | "out"): string {
  const prefix = phase === "in" ? "Check-in" : "Check-out";
  if (kind === "image") return `${prefix} Photo`;
  if (kind === "video") return `${prefix} Video`;
  return `${prefix} Attachment`;
}

export function resolveOutsideMediaName(
  url: string,
  explicitName?: string | null,
  phase: "in" | "out" = "in",
  forceImageHint = false,
): string {
  const trimmed = (explicitName || "").trim();
  if (trimmed && !PLACEHOLDER_NAMES.has(trimmed.toLowerCase())) {
    return trimmed;
  }

  const rawSegment = attachmentName(url, null, "");
  const cleaned = stripStorageIdPrefix(rawSegment);
  const ext = attachmentExtension("", url);
  const urlKind = forceImageHint && !ext ? "image" : attachmentKind(cleaned, null, url);
  const fallback = fallbackLabel(urlKind, phase);

  // `uploadMediaToS3` writes `<32hex>.<ext>` without an original filename.
  if (!cleaned || /^[0-9a-f]{32}(\.[a-z0-9]+)?$/i.test(cleaned)) {
    return ext ? `${fallback}.${ext}` : fallback;
  }

  return cleaned;
}

export function extractAllMedia(record: OutsideMediaRecordLike): OutsideMediaItem[] {
  const items: OutsideMediaItem[] = [];

  const add = (
    url: unknown,
    name: string | null | undefined,
    rawType: string | undefined,
    phase: "in" | "out",
    forceImageHint = false,
  ) => {
    if (typeof url !== "string" || !url.trim()) return;
    const cleanUrl = url.trim();
    if (items.some((i) => i.url === cleanUrl)) return;

    const displayName = resolveOutsideMediaName(cleanUrl, name, phase, forceImageHint);
    const kind = attachmentKind(displayName, null, cleanUrl);
    const isVideo = kind === "video" || (rawType === "video" && kind === "file");
    const isImage = kind === "image" || (forceImageHint && kind === "file");

    let type: OutsideMediaItem["type"] = "file";
    let mimeType: string | null = null;
    if (isVideo) {
      type = "video";
      mimeType = "video/";
    } else if (isImage) {
      type = "image";
      mimeType = "image/";
    }

    items.push({ url: cleanUrl, name: displayName, type, mimeType });
  };

  const parseMediaArray = (val: unknown, phase: "in" | "out") => {
    if (!val) return;
    let arr = val;
    if (typeof arr === "string") {
      try {
        arr = JSON.parse(arr);
      } catch {
        return;
      }
    }
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (typeof item === "string") {
        add(item, null, undefined, phase);
      } else if (item && typeof item === "object") {
        const obj = item as { url?: unknown; name?: string | null; type?: string };
        add(obj.url, obj.name, obj.type, phase);
      }
    }
  };

  parseMediaArray(record.work_media_urls, "in");
  if (record.work_image_url) add(record.work_image_url, null, "image", "in", true);

  parseMediaArray(record.work_check_out_media_urls, "out");
  if (record.work_check_out_image_url) add(record.work_check_out_image_url, null, "image", "out", true);

  return items;
}
