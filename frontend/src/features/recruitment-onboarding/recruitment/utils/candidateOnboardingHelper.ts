import { uiText as appUiText } from "@/i18n/ui-text";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notify";
import type { Job, Candidate } from "../types";

export interface MoveCandidateToOnboardingParams {
  candidate: Candidate;
  branchId: string;
  joinDate: string;
  job?: Job;
  actorName: string;
  actorRole: string;
}

export async function executeMoveCandidateToOnboarding(
  params: MoveCandidateToOnboardingParams
): Promise<boolean> {
  const { candidate, branchId, joinDate, actorName, actorRole } = params;

  let data: { request: { id: string } };
  try {
    data = await api.post<{ request: { id: string } }>("/onboarding/start", {
      candidateId: candidate.id,
      branchId,
      joinDate,
      requestedBy: actorName,
    });
  } catch (error) {
    toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to start onboarding journey"), "error");
    return false;
  }

  toast(appUiText("Moved to Onboarding"), appUiText("{{value0}} has been added to Onboarding with master credentials transferred.", { value0: (candidate.full_name) }), "success");
  logActivity({
    module: "onboarding",
    action: "created",
    entityType: "onboarding_request",
    entityId: data.request.id,
    actorName,
    actorRole,
    description: `${candidate.full_name} moved from Recruitment to Onboarding after being hired`,
  });
  notify({
    source: "onboarding",
    type: "info",
    title: "Onboarding started",
    message: `${candidate.full_name}'s onboarding journey has begun.`,
    entityId: data.request.id,
  });

  return true;
}
