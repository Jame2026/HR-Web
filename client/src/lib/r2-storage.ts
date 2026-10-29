import { api } from "@/shared/lib/apiClient";

const R2_PUBLIC_URL = import.meta.env.VITE_R2_PUBLIC_URL || "";

export async function getDocumentUploadUrl(key: string): Promise<{ uploadUrl: string; publicUrl: string }> {
  return api.post("/storage/upload-url", { key });
}

export async function deleteDocument(key: string): Promise<void> {
  await api.post("/storage/delete", { key });
}

export function getDocumentPublicUrl(key: string): string {
  return `${R2_PUBLIC_URL}/${key}`;
}

// Uploads any File to the configured S3-compatible object store.
export async function uploadFileToR2(file: File, folder: string): Promise<string> {
  const key = `${folder}/${Date.now()}_${file.name}`;
  const { uploadUrl, publicUrl } = await getDocumentUploadUrl(key);
  const res = await fetch(uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });
  if (!res.ok) throw new Error("Failed to upload file to storage");
  return publicUrl;
}

export function isCloudflareR2Url(url: string | null): boolean {
  if (!url || !R2_PUBLIC_URL) return false;
  try {
    const r2Host = new URL(R2_PUBLIC_URL).hostname;
    return new URL(url).hostname === r2Host;
  } catch {
    return false;
  }
}

export function extractR2Key(url: string): string | null {
  if (!R2_PUBLIC_URL) return null;
  try {
    const r2Prefix = R2_PUBLIC_URL.replace(/\/$/, "");
    if (!url.startsWith(r2Prefix)) return null;
    return url.slice(r2Prefix.length + 1);
  } catch {
    return null;
  }
}
