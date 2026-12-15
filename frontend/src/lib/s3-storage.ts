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


export type UploadPurpose =
  | "employee-profile"
  | "employee-training"
  | "onboarding"
  | "leave"
  | "attendance"
  | "working-outside"
  | "mission"
  | "warning"
  | "complaint"
  | "exit"
  | "candidate"
  | "asset-document"
  | "asset-movement"
  | "asset-assignment"
  | "asset-repair"
  | "asset-purchase"
  | "company-document"
  | "employee-photo"
  | "asset-photo"
  | "meeting-room-photo"
  | "logo";

export interface UploadTarget {
  purpose: UploadPurpose;
  ownerId?: string | null;
}

async function getUploadUrl(target: UploadTarget, fileName: string, contentType: string) {
  return api.post<{ uploadUrl: string; publicUrl: string; key: string; headers?: Record<string, string> }>(
    "/storage/upload-url",
    // ownerId undefined is dropped from the JSON (means "myself"); null means "not saved yet".
    { purpose: target.purpose, ownerId: target.ownerId, fileName, contentType }
  );
}

export async function deleteS3File(key: string): Promise<void> {
  await api.post("/storage/delete", { key });
}

export function getS3KeyFromUrl(url: string): string | null {
  if (!S3_PUBLIC_URL) return null;
  try {
    const candidates = [S3_PUBLIC_URL];
    if (typeof window !== "undefined") {
      const bucketPath = new URL(S3_PUBLIC_URL).pathname.replace(/\/+$/, "");
      if (bucketPath && bucketPath !== "/") {
        candidates.push(`${window.location.origin}${bucketPath}`);
      }
    }
    // Photo URLs carry a ?v= version; the stored key is the path only.
    const path = url.split(/[?#]/)[0];
    for (const base of candidates) {
      const prefix = `${base.replace(/\/+$/, "")}/`;
      if (path.startsWith(prefix)) {
        return decodeURIComponent(path.slice(prefix.length)) || null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function prepareUploadFile(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const compressedBlob = await compressImage(file);
    return new File([compressedBlob], `${file.name.replace(/\.[^.]*$/, "") || "image"}.jpg`, { type: compressedBlob.type });
  } catch {
    return file;
  }
}

async function putFile(uploadUrl: string, file: File, headers?: Record<string, string>, signal?: AbortSignal) {
  return fetch(uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type || "application/octet-stream", ...headers },
    signal,
  });
}

export async function uploadFileToS3(
  file: File,
  target: UploadTarget,
  onProgress?: (pct: number) => void,
): Promise<S3FileItem> {
  const uploadFile = await prepareUploadFile(file);
  const contentType = uploadFile.type || "application/octet-stream";

  onProgress?.(15);
  const { uploadUrl, publicUrl, key, headers } = await getUploadUrl(target, uploadFile.name, contentType);
  onProgress?.(45);

  const res = await putFile(uploadUrl, uploadFile, headers);
  if (!res.ok) throw new Error("Failed to upload file to AWS S3");

  onProgress?.(100);
  return { url: publicUrl, name: file.name, size: file.size, type: contentType, key };
}

/**
 * Upload multiple files to AWS S3 in sequence.
 */
export async function uploadMultipleFilesToS3(
  files: File[],
  target: UploadTarget,
  onProgress?: (index: number, pct: number) => void
): Promise<S3FileItem[]> {
  const results: S3FileItem[] = [];
  for (let i = 0; i < files.length; i++) {
    const item = await uploadFileToS3(files[i], target, (pct) => onProgress?.(i, pct));
    results.push(item);
  }
  return results;
}

export async function uploadMediaToS3(
  file: File,
  target: UploadTarget,
  onProgress?: (pct: number) => void
): Promise<MediaItem> {
  const isVideo = file.type.startsWith("video/");
  const uploadFile = await prepareUploadFile(file);

  onProgress?.(10);
  const { uploadUrl, publicUrl, headers } = await getUploadUrl(target, uploadFile.name, uploadFile.type || "application/octet-stream");
  onProgress?.(40);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30_000);
  let res: Response;
  try {
    res = await putFile(uploadUrl, uploadFile, headers, controller.signal);
  } catch (err) {
    if ((err as Error)?.name === "AbortError") {
      throw new Error("Attachment upload timed out. Please try again.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
  if (!res.ok) throw new Error("Failed to upload file to S3");

  onProgress?.(100);
  return {
    url: publicUrl,
    type: isVideo ? "video" : "image",
    name: file.name,
  };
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
