import { api } from "@/shared/lib/apiClient";

let cachedHrIds: string[] | null = null;
let cachedHrTimestamp = 0;
let inflightHrPromise: Promise<string[]> | null = null;

export function getStoredHrReviewerIds(): string[] {
  return cachedHrIds || [];
}

export async function fetchHrReviewerIds(force = false): Promise<string[]> {
  if (!force && cachedHrIds && Date.now() - cachedHrTimestamp < 120000) {
    return cachedHrIds;
  }
  if (inflightHrPromise) return inflightHrPromise;

  inflightHrPromise = (async () => {
    try {
      const value = await api.get<string | null>("/reference/leave-hr-reviewers");

      let ids: string[] = [];
      if (value) {
        try {
          ids = JSON.parse(value);
        } catch {
          ids = value.split(",").map((s: string) => s.trim()).filter(Boolean);
        }
      }
      if (Array.isArray(ids) && ids.every((id) => typeof id === "string")) {
        cachedHrIds = ids;
        cachedHrTimestamp = Date.now();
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
  const list = reviewerIds ?? getStoredHrReviewerIds();
  if (employeeId && list.includes(employeeId)) return true;
  if (employeeCode && list.includes(employeeCode)) return true;
  return false;
}

