import { api } from "@/shared/lib/apiClient";

const S3_PUBLIC_URL = import.meta.env.VITE_S3_PUBLIC_URL || "";

export interface MediaItem {
  url: string;
  type: "image" | "video";
  name: string;
}

export interface S3FileItem {
  url: string;
  name: string;
  size: number;
  type: string;
  key: string;
}

/**
 * Keep the bucket organized by what is stored, while retaining the feature
 * path below the category for traceability and server-side access checks.
 *
 * Images always live below `avatars/`; every other file type lives below
 * `documents/` (including videos and binary attachments).
 */
export function getStorageFolder(file: File, folder: string): string {
  const category = file.type.toLowerCase().startsWith("image/") ? "avatars" : "documents";
  const scopedFolder = folder.replace(/^\/+|\/+$/g, "");
  return scopedFolder ? `${category}/${scopedFolder}` : category;
}

export function createStorageId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function getUploadUrl(key: string, contentType: string) {
  return api.post<{ uploadUrl: string; publicUrl: string; key: string; headers?: Record<string, string> }>(
    "/storage/upload-url", { key, contentType }
  );
}

export async function deleteS3File(key: string): Promise<void> {
  await api.post("/storage/delete", { key });
}

export function getS3PublicUrl(key: string): string {
  return `${S3_PUBLIC_URL.replace(/\/$/, "")}/${key}`;
}

export function getS3KeyFromUrl(url: string): string | null {
  if (!S3_PUBLIC_URL) return null;
  try {
    const prefix = `${S3_PUBLIC_URL.replace(/\/+$/, "")}/`;
    if (!url.startsWith(prefix)) return null;
    return url.slice(prefix.length) || null;
  } catch {
    return null;
  }
}

/**
 * Upload a document or generic file to AWS S3.
 * Preserves original file extension and MIME type.
 */
export async function uploadFileToS3(
  file: File,
  folder: string,
  onProgress?: (pct: number) => void,
  options?: { objectBaseName?: string },
): Promise<S3FileItem> {
  const isImage = file.type.startsWith("image/");
  let uploadFile: File = file;
  if (isImage) {
    try {
      const compressedBlob = await compressImage(file);
      uploadFile = new File([compressedBlob], file.name, { type: compressedBlob.type });
    } catch {
      uploadFile = file;
    }
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.{2,}/g, "_");
  const extension = cleanName.match(/\.[a-zA-Z0-9]+$/)?.[0] || "";
  const baseName = options?.objectBaseName?.trim().toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
  const storedName = baseName
    ? `${baseName}${uploadFile !== file ? ".jpg" : extension}`
    : uploadFile !== file ? `${cleanName.replace(/\.[^.]*$/, "")}.jpg` : cleanName;
  const key = `${getStorageFolder(uploadFile, folder)}/${createStorageId()}_${storedName}`;

  onProgress?.(15);
  const { uploadUrl, publicUrl, key: storedKey, headers } = await getUploadUrl(key, uploadFile.type || "application/octet-stream");
  onProgress?.(45);

  const res = await fetch(uploadUrl, {
    method: "PUT",
    body: uploadFile,
    headers: { "Content-Type": uploadFile.type || "application/octet-stream", "If-None-Match": "*", ...headers },
  });
  if (!res.ok) throw new Error("Failed to upload file to AWS S3");

  onProgress?.(100);
  return {
    url: publicUrl,
    name: file.name,
    size: file.size,
    type: uploadFile.type || "application/octet-stream",
    key: storedKey,
  };
}

/**
 * Upload multiple files to AWS S3 in sequence.
 */
export async function uploadMultipleFilesToS3(
  files: File[],
  folder: string,
  onProgress?: (index: number, pct: number) => void
): Promise<S3FileItem[]> {
  const results: S3FileItem[] = [];
  for (let i = 0; i < files.length; i++) {
    const item = await uploadFileToS3(files[i], folder, (pct) => onProgress?.(i, pct));
    results.push(item);
  }
  return results;
}

/**
 * Upload a single file to S3 via presigned URL.
 * Images are compressed before upload; videos are sent as-is.
 * Returns a MediaItem with the public URL, type, and original name.
 */
export async function uploadMediaToS3(
  file: File,
  folder: string,
  onProgress?: (pct: number) => void
): Promise<MediaItem> {
  const isVideo = file.type.startsWith("video/");
  const isImage = file.type.startsWith("image/");

  let uploadFile: File;
  if (isImage) {
    const compressedBlob = await compressImage(file);
    uploadFile = new File([compressedBlob], file.name, { type: compressedBlob.type });
  } else {
    uploadFile = file;
  }

  const originalExt = file.name.split(".").pop() || "";
  const ext = isVideo ? (originalExt || "mp4") : isImage ? (originalExt || "jpg") : (originalExt || "bin");
  const key = `${getStorageFolder(uploadFile, folder)}/${createStorageId()}.${isImage ? "jpg" : ext}`;

  onProgress?.(10);
  const { uploadUrl, publicUrl, headers } = await getUploadUrl(key, uploadFile.type || "application/octet-stream");
  onProgress?.(40);

  const res = await fetch(uploadUrl, {
    method: "PUT",
    body: uploadFile,
    headers: { "Content-Type": uploadFile.type || "application/octet-stream", "If-None-Match": "*", ...headers },
  });
  if (!res.ok) throw new Error("Failed to upload file to S3");

  onProgress?.(100);
  return {
    url: publicUrl,
    type: isVideo ? "video" : "image",
    name: file.name,
  };
}

/**
 * Upload multiple files to S3 in sequence.
 * Returns an array of MediaItem objects.
 */
export async function uploadMultipleMediaToS3(
  files: File[],
  folder: string,
  onProgress?: (index: number, pct: number) => void
): Promise<MediaItem[]> {
  const results: MediaItem[] = [];
  for (let i = 0; i < files.length; i++) {
    const item = await uploadMediaToS3(files[i], folder, (pct) => onProgress?.(i, pct));
    results.push(item);
  }
  return results;
}

async function compressImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Couldn't read image."));
      el.src = url;
    });
    const max = 1600;
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")?.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't process image."))), "image/jpeg", 0.85)
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
