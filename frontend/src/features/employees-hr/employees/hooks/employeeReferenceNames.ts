import { getStoredSession, subscribeSession } from "@/lib/session";
import { api, getMutationVersion } from "@/shared/lib/apiClient";

export type NameList = "departments" | "divisions" | "positions" | "employee-levels" | "contract-types" | "job-statuses";
const MAX_AGE_MS = 60_000;
const lists = new Map<NameList, { names: string[]; expiresAt: number }>();
let activeScope: string | null = null;
let mutationVersion = 0;
let generation = 0;

export function invalidateEmployeeReferenceNames() {
  lists.clear();
  generation++;
}

subscribeSession(invalidateEmployeeReferenceNames);
// subscribeSession covers this tab; storage events cover sign-in/out in another tab.
if (typeof window !== "undefined") {
  window.addEventListener("storage", ({ key }) => {
    if (key === null || key === "access_token" || key === "refresh_token") invalidateEmployeeReferenceNames();
  });
}

// The API client otherwise joins GETs by URL alone. Rotate even on A -> B -> A.
function employeeReadOptions(scope: string | null) {
  const version = getMutationVersion();
  if (scope !== activeScope || version !== mutationVersion) {
    invalidateEmployeeReferenceNames();
    activeScope = scope;
    mutationVersion = version;
  }
  return { inFlightScope: `employees:${generation}` };
}

export async function loadEmployeeReferenceNames(list: NameList, scope: string | null) {
  const options = employeeReadOptions(scope);
  const started = generation;
  const reusable = scope && getStoredSession() !== null;
  const cached = lists.get(list);
  if (reusable && cached && Date.now() < cached.expiresAt) return cached.names.slice();

  const rows = await api.get<{ name: string }[]>(`/reference/${list}`, { ...options, cache: "no-store" });
  const signedOutWhileLoading = reusable && getStoredSession() === null;
  if (signedOutWhileLoading) return [];
  const names = [...new Set(rows.map(row => row.name).filter(name => typeof name === "string" && name))];
  if (reusable && started === generation && mutationVersion === getMutationVersion()) {
    lists.set(list, { names, expiresAt: Date.now() + MAX_AGE_MS });
  }
  return names.slice();
}
