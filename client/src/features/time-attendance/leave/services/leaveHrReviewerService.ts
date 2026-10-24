import { supabase } from "@/lib/supabase";

let cachedHrIds: string[] | null = null;
let cachedHrTimestamp = 0;
let inflightHrPromise: Promise<string[]> | null = null;

export function getStoredHrReviewerIds(): string[] {
  if (cachedHrIds) return cachedHrIds;
  try {
    const raw = localStorage.getItem("hrsystem_leave_hr_reviewer_ids");
    if (raw) {
      cachedHrIds = JSON.parse(raw);
      return cachedHrIds!;
    }
    const single = localStorage.getItem("hrsystem_leave_hr_reviewer_id");
    if (single) {
      cachedHrIds = [single];
      return cachedHrIds;
    }
  } catch {
    // ignore
  }
  return [];
}

export async function fetchHrReviewerIds(force = false): Promise<string[]> {
  if (!force && cachedHrIds && Date.now() - cachedHrTimestamp < 120000) {
    return cachedHrIds;
  }
  if (inflightHrPromise) return inflightHrPromise;

  inflightHrPromise = (async () => {
    try {
      const { data } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "leave_hr_reviewer_ids")
        .maybeSingle();

      let ids: string[] = [];
      if (data?.value) {
        try {
          ids = JSON.parse(data.value);
        } catch {
          ids = data.value.split(",").map((s: string) => s.trim()).filter(Boolean);
        }
      }
      if (Array.isArray(ids) && ids.length > 0) {
        cachedHrIds = ids;
        cachedHrTimestamp = Date.now();
        localStorage.setItem("hrsystem_leave_hr_reviewer_ids", JSON.stringify(ids));
        return ids;
      }
    } catch (err) {
      console.warn("fetchHrReviewerIds error:", err);
    }
    const fallback = getStoredHrReviewerIds();
    cachedHrIds = fallback;
    cachedHrTimestamp = Date.now();
    return fallback;
  })().finally(() => {
    inflightHrPromise = null;
  });

  return inflightHrPromise;
}

export function isEmployeeHrReviewer(
  employeeId?: string | null,
  employeeCode?: string | null,
  reviewerIds?: string[]
): boolean {
  if (!employeeId && !employeeCode) return false;
  const list = reviewerIds && reviewerIds.length > 0 ? reviewerIds : getStoredHrReviewerIds();
  if (employeeId && list.includes(employeeId)) return true;
  if (employeeCode && list.includes(employeeCode)) return true;
  return false;
}

