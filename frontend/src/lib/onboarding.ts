import { api } from "@/shared/lib/apiClient";

export * from "./onboardingConstants";

interface StartInput {
  employeeId?: string;
  candidateId?: string;
  branchId?: string;
  joinDate?: string;
  selectedDocNames?: string[];
  requestedBy?: string;
}

/**
 * POST /onboarding/start: the server builds the request, its documents (CV and candidate files transferred)
 * and checklist in one transaction, or returns the open request. Returns { data: request, error }.
 */
export async function startOnboarding(input: StartInput): Promise<{ data: any; error: any }> {
  try {
    const result = await api.post<{ request: any; created: boolean; employeeId: string }>("/onboarding/start", input);
    return { data: result.request, error: null };
  } catch (err: any) {
    return { data: null, error: err instanceof Error ? err : new Error(err?.message || "Failed to start onboarding") };
  }
}

export function startOnboardingForEmployee(
  employeeId: string,
  requestedBy: string,
  selectedDocNames?: string[]
) {
  return startOnboarding({ employeeId, requestedBy, selectedDocNames });
}
