import { api } from "@/shared/lib/apiClient";
import { extractR2Key, deleteDocument, isCloudflareR2Url } from "@/lib/r2-storage";
import { getS3KeyFromUrl, deleteS3File } from "@/lib/s3-storage";
import type { BinItem } from "../types";

const OFFER_STORE = "hrm_offer_letters_store";

/**
 * Permanently deletes one item through the server (administrators only). For user accounts the
 * server also deletes the login, so the account cannot come back as "unassigned". Returns an error or null.
 */
export async function deleteForeverSingleItem(item: BinItem): Promise<any> {
  try {
    await api.delete(`/recycle-bin/${item.table}/${encodeURIComponent(String(item.id))}`);
  } catch (err: any) {
    return err instanceof Error ? err : new Error(err?.message || "Failed to delete item permanently");
  }
  if (item.table === "offer_letters") {
    try {
      const raw = localStorage.getItem(OFFER_STORE);
      if (raw) localStorage.setItem(OFFER_STORE, JSON.stringify(JSON.parse(raw).filter((o: any) => o.id !== item.id)));
    } catch (_e) { /* localStorage cleanup is best-effort only */ }
  }
  if (item.table === "documents" && item.raw?.file_url) {
    const s3Key = getS3KeyFromUrl(item.raw.file_url);
    if (s3Key) deleteS3File(s3Key).catch(() => {});
    else if (isCloudflareR2Url(item.raw.file_url)) {
      const key = extractR2Key(item.raw.file_url);
      if (key) deleteDocument(key).catch(() => {});
    } else if (item.raw.file_url.includes("/storage/v1/")) {
      const filePath = item.raw.file_url.split("/documents/")[1];
      if (filePath) deleteDocument(filePath).catch(() => {});
    }
  }
  return null;
}
