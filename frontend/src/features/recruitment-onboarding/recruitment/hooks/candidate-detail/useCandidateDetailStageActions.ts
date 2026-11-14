import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback } from "react";
import type { NavigateFunction } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { startOnboardingForCandidate } from "@/lib/onboardingCandidate";
import { STAGE_CONFIG } from "../../constants";
import { checkInterviewStageProgressionGate } from "../../constants/evidenceConfig";
import type { Candidate, Interview } from "../../types";
import {
  notifyCandidateShortlisted,
  notifyCandidateSelected,
  notifyRejected,
} from "@/services/notifications/recruitmentNotificationTriggers";

interface UseCandidateDetailStageActionsProps {
  id: string | undefined;
  candidate: Candidate | null;
  interviews: Interview[];
  actorName: string;
  roleName?: string;
  navigate: NavigateFunction;
  loadCandidate: (cid: string) => Promise<void>;
  setCandidate: React.Dispatch<React.SetStateAction<Candidate | null>>;
  setIsEditingNotes: (editing: boolean) => void;
  setSavingNotes: (saving: boolean) => void;
  notesText: string;
}

export function useCandidateDetailStageActions({
  id,
  candidate,
  interviews,
  actorName,
  roleName,
  navigate,
  loadCandidate,
  setCandidate,
  setIsEditingNotes,
  setSavingNotes,
  notesText,
}: UseCandidateDetailStageActionsProps) {
  const updateStage = useCallback(
    async (stage: string) => {
      if (!id || !candidate) return;

      const gate = checkInterviewStageProgressionGate(candidate.stage, stage, candidate, interviews);
      if (!gate.allowed) {
        toast(
          appUiText("Stage Transition Blocked"),
          gate.reason || appUiText("Both Interview Schedule and Evaluation forms must be completed before moving forward."),
          "warning"
        );
        return;
      }

      try {
        await api.post(`/recruitment/candidates/${id}/stage`, { stage });
      } catch (error) {
        console.error("Failed to update candidate stage:", error);
        toast(appUiText("Error"), appUiText("Failed to update candidate stage: {{value0}}", { value0: (error instanceof Error ? error.message : "Unknown error") }), "error");
        return;
      }
      setCandidate((prev) => (prev ? { ...prev, stage } : prev));

      if (stage === "hired") {
        try {
          const { error: obErr } = await startOnboardingForCandidate(id, actorName);
          if (obErr) {
            console.error("Failed to create onboarding request:", obErr);
            toast(appUiText("Warning"), "Stage updated to Hired, but onboarding enrollment encountered an issue: " + (obErr.message || "Unknown error"), "warning");
          } else {
            toast(appUiText("Enrolled in Onboarding"), appUiText("{{value0}} is now officially enrolled in the Onboarding pipeline.", { value0: (candidate.full_name) }), "success");
          }
        } catch (err: any) {
          console.error("Failed to enroll in onboarding:", err);
        }
      } else {
        toast(appUiText("Stage Updated"), appUiText("Candidate moved to {{value0}}.", { value0: (STAGE_CONFIG[stage]?.label || stage) }), "success");
      }

      // Canonical Notification Engine Dispatch
      if (stage === "shortlisted") {
        void notifyCandidateShortlisted({
          candidate,
          jobTitle: candidate.job_postings?.title || "Specialist",
          actorName,
          businessUnit: candidate.job_postings?.branches?.name,
        }).catch((e) => console.error("[notifyCandidateShortlisted] error:", e));
      } else if (stage === "selected") {
        void notifyCandidateSelected({
          candidate,
          jobTitle: candidate.job_postings?.title || "Specialist",
          selectedBy: actorName,
          businessUnit: candidate.job_postings?.branches?.name,
        }).catch((e) => console.error("[notifyCandidateSelected] error:", e));
      } else if (stage === "rejected") {
        void notifyRejected({
          entityType: "candidate",
          entityId: id,
          entityCode: candidate.full_name,
          entityTitle: `Candidate: ${candidate.full_name}`,
          rejectedBy: actorName,
          rejectorRole: roleName || "HR Manager",
          reason: "Candidate stage marked as rejected",
          businessUnit: candidate.job_postings?.branches?.name,
        }).catch((e) => console.error("[notifyRejected candidate] error:", e));
      }

      logActivity({
        module: "hire",
        action: stage === "hired" ? "processed" : stage === "rejected" ? "rejected" : "updated",
        entityType: "candidate",
        entityId: id,
        actorName,
        actorRole: roleName || "Unknown",
        description: `${candidate.full_name} moved to ${STAGE_CONFIG[stage]?.label || stage}`,
      });
    },
    [id, candidate, interviews, actorName, roleName, setCandidate]
  );

  const rateCandidate = useCallback(
    async (star: number) => {
      if (!id) return;
      try {
        await api.post(`/recruitment/candidates/${id}/rating`, { rating: star });
      } catch {
        toast(appUiText("Error"), appUiText("Failed to save rating"), "error");
        return;
      }
      setCandidate((prev) => (prev ? { ...prev, rating: star } : prev));
      toast(appUiText("Rating Saved"), appUiText("{{value0}}/5 stars recorded.", { value0: (star) }), "success");
    },
    [id, setCandidate]
  );

  const handleSaveNotes = useCallback(async () => {
    if (!id) return;
    setSavingNotes(true);
    try {
      await api.put(`/recruitment/candidates/${id}/profile`, { notes: notesText.trim() });
    } catch {
      setSavingNotes(false);
      toast(appUiText("Error"), appUiText("Failed to save notes"), "error");
      return;
    }
    setSavingNotes(false);
    setCandidate((prev) => (prev ? { ...prev, notes: notesText.trim() } : prev));
    setIsEditingNotes(false);
    toast(appUiText("Notes Saved"), appUiText("Candidate recruiter notes updated."), "success");
  }, [id, notesText, setCandidate, setIsEditingNotes, setSavingNotes]);

  const deleteCandidate = useCallback(async () => {
    if (!id || !candidate) return;
    try {
      await api.delete(`/recruitment/candidates/${id}`);
    } catch {
      toast(appUiText("Error"), appUiText("Failed to delete candidate"), "error");
      return;
    }
    toast(appUiText("Candidate Deleted"), appUiText("{{value0}} was removed.", { value0: (candidate.full_name) }), "success");
    navigate("/hire");
  }, [id, candidate, navigate]);

  const handleAddApplication = useCallback(
    async (jobPostingId: string, source?: string, notes?: string) => {
      if (!id) return false;
      try {
        await api.post(`/recruitment/candidates/${id}/applications`, {
          job_posting_id: jobPostingId,
          source: source || candidate?.source || "Direct",
          notes: notes || null,
        });
        toast(appUiText("Application Created"), appUiText("Candidate added to new vacancy pipeline."), "success");
        await loadCandidate(id);
        return true;
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to create application"), "error");
        return false;
      }
    },
    [id, candidate, loadCandidate]
  );

  return {
    updateStage,
    rateCandidate,
    handleSaveNotes,
    deleteCandidate,
    handleAddApplication,
  };
}
