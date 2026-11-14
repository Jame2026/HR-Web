import { uiText as appUiText } from "@/i18n/ui-text";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Candidate, Job } from "../types";

export async function executeMoveToOnboarding(params: {
  candidate: Candidate;
  branchId: string;
  joinDate: string;
  actorName: string;
  jobs: Job[];
  branches: any[];
}): Promise<boolean> {
  const { candidate, branchId, joinDate, actorName, branches } = params;
  if (!branchId || !joinDate) return false;

  const isSite = branchId.startsWith("site:");
  const site = isSite ? branches.find((item: any) => item.id === branchId) : null;
  const targetBranchId = isSite ? site?.branch_id : branchId;
  const defaultWorkLocationId = isSite ? branchId.slice(5) : null;
  if (!targetBranchId) {
    toast(appUiText("Error"), appUiText("The selected site is not linked to a business unit."), "error");
    return false;
  }

  try {
    await api.post("/onboarding/start", {
      candidateId: candidate.id,
      branchId: targetBranchId,
      defaultWorkLocationId,
      joinDate,
      requestedBy: actorName,
    });
    toast(appUiText("Moved to Onboarding"), appUiText("{{value0}} is now in onboarding with their candidate information transferred.", { value0: (candidate.full_name) }), "success");
    return true;
  } catch (error) {
    toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to move candidate to onboarding"), "error");
    return false;
  }
}