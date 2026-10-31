import { api } from "@/shared/lib/apiClient";
import type { BinItem } from "../types";

const OFFER_STORE = "hrm_offer_letters_store";

/** Restores one item through the server, which checks access and restores what was deleted with it. Returns an error or null. */
export async function restoreSingleItem(item: BinItem): Promise<any> {
  try {
    await api.post(`/recycle-bin/${item.table}/${encodeURIComponent(String(item.id))}/restore`);
  } catch (err: any) {
    return err instanceof Error ? err : new Error(err?.message || "Failed to restore item");
  }
  if (item.table === "offer_letters") {
    try {
      const raw = localStorage.getItem(OFFER_STORE);
      if (raw) {
        const list = JSON.parse(raw);
        const updated = list.map((o: any) => (o.id === item.id ? { ...o, deleted_at: null, deleted_by: null } : o));
        localStorage.setItem(OFFER_STORE, JSON.stringify(updated));
      }
    } catch (_e) { /* localStorage unavailable – the server is the source of truth */ }
  }
  return null;
}
