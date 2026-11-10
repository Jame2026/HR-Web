import { api } from "@/shared/lib/apiClient";
import type { CandidateApproval } from "../types";

export async function saveCandidateApproval(
  approval: CandidateApproval
): Promise<CandidateApproval> {
  const now = new Date().toISOString();

  const sigs = approval.signatories;
  const allApproved =
    sigs.ceo.status === "approved" &&
    sigs.hr_manager.status === "approved" &&
    sigs.division_director.status === "approved" &&
    sigs.chairwoman.status === "approved";

  const updated: CandidateApproval = {
    ...approval,
    id: approval.id || `caf_${approval.candidate_id}`,
    status: allApproved ? "approved" : approval.status === "draft" ? "in_review" : approval.status,
    updated_at: now,
    completed_at: allApproved ? approval.completed_at || now : null,
  };

  return api.put<CandidateApproval>(`/recruitment/candidates/${encodeURIComponent(updated.candidate_id)}/approval`, updated);
}

export function isCandidateApprovalCompleted(approval: CandidateApproval | null): boolean {
  if (!approval) return false;
  if (approval.status === "approved") return true;

  const s = approval.signatories;
  return Boolean(
    s &&
    s.ceo?.status === "approved" &&
    s.hr_manager?.status === "approved" &&
    s.division_director?.status === "approved" &&
    s.chairwoman?.status === "approved"
  );
}
