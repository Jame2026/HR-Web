import { api } from "@/shared/lib/apiClient";

export interface SettingRow { key: string; value: string | null; type?: string | null; updated_at?: string; is_set?: boolean }
type Result<T> = { data: T | null; error: { message: string } | null };

const wrap = <T,>(promise: Promise<T>): Promise<Result<T>> =>
  promise.then((data) => ({ data, error: null })).catch((err) => ({ data: null, error: { message: err?.message || "Request failed" } }));

/** Reads settings; secrets come back as value "" with is_set (the server never returns them). */
export const getSystemSettings = (keys?: readonly string[]) =>
  wrap(api.get<SettingRow[]>(`/settings/system${keys?.length ? `?keys=${encodeURIComponent(keys.join(","))}` : ""}`));

/** Saves settings (company-wide settings access). An empty secret keeps the saved value. */
export const saveSystemSettings = (entries: { key: string; value: unknown; type?: string | null }[]) =>
  wrap(api.put<{ written: number }>("/settings/system", {
    entries: entries.map(({ key, value, type }) => ({
      key,
      value: value == null ? null : typeof value === "boolean" || typeof value === "number" ? value : String(value),
      ...(type ? { type } : {}),
    })),
  }));
