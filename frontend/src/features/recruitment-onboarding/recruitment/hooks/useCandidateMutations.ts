import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { uploadFileToS3 } from "@/lib/s3-storage";
import type { Job, Candidate } from "../types";
import { STAGE_CONFIG } from "../constants";
import { dispatchCandidateStageNotification } from "../utils/candidateStageNotificationHelper";
import { executeMoveCandidateToOnboarding } from "../utils/candidateOnboardingHelper";

interface UseCandidateMutationsProps {
  actorName: string;
  actorRole: string;
  loadData: () => Promise<void>;
}

export function useCandidateMutations({
  actorName,
  actorRole,
  loadData,
}: UseCandidateMutationsProps) {
  const [movingToOnboarding, setMovingToOnboarding] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);

  const updateCandidateStage = useCallback(
    async (id: string, stage: string) => {
      try {
        await api.post(`/recruitment/candidates/${encodeURIComponent(id)}/stage`, { stage });
      } catch (error) {
        console.error("Failed to update candidate stage:", error);
        toast(appUiText("Error"), appUiText("Failed to update candidate stage: {{value0}}", { value0: (error instanceof Error ? error.message : "Unknown error") }), "error");
        return;
      }
      toast(appUiText("Stage updated"), appUiText("Candidate moved to {{value0}}.", { value0: (STAGE_CONFIG[stage]?.label || stage) }), "success");

      await dispatchCandidateStageNotification({
        candidateId: id,
        stage,
        actorName,
        actorRole,
      });

      loadData();
    },
    [actorName, actorRole, loadData]
  );

  const rateCandidate = useCallback(
    async (id: string, rating: number) => {
      try {
        await api.post(`/recruitment/candidates/${id}/rating`, { rating });
      } catch {
        toast(appUiText("Error"), appUiText("Failed to save rating"), "error");
        return;
      }
      toast(appUiText("Rating saved"), appUiText("Candidate rated {{value0}}/5.", { value0: (rating) }), "success");
      loadData();
    },
    [loadData]
  );

  const deleteCandidate = useCallback(
    async (id: string, name: string) => {
      if (!await confirmAction(appUiText("Move candidate \"{{value0}}\" to Recycle Bin?", { value0: (name) }))) return;
      try {
        await api.delete(`/recruitment/candidates/${id}`);
      } catch {
        toast(appUiText("Error"), appUiText("Failed to delete candidate"), "error");
        return;
      }
      toast(appUiText("Candidate Deleted"), appUiText("Candidate sent to Recycle Bin."), "success");
      loadData();
    },
    [loadData]
  );

  const handleMoveToOnboarding = useCallback(
    async (
      candidate: Candidate,
      branchId: string,
      joinDate: string,
      job?: Job
    ) => {
      if (movingToOnboarding) return false;
      setMovingToOnboarding(true);
      try {
        const ok = await executeMoveCandidateToOnboarding({
          candidate,
          branchId,
          joinDate,
          job,
          actorName,
          actorRole,
        });
        if (ok) loadData();
        return ok;
      } finally {
        setMovingToOnboarding(false);
      }
    },
    [movingToOnboarding, actorName, actorRole, loadData]
  );

  const uploadCandidateResume = useCallback(
    async (candidateId: string, file: File) => {
      setUploadingResume(true);
      try {
        // Check candidate access before uploading; storage also authorizes this candidate-owned prefix.
        await api.get(`/recruitment/candidates/${candidateId}`);
        const item = await uploadFileToS3(file, { purpose: "candidate", ownerId: candidateId });
        await api.post(`/recruitment/candidates/${candidateId}/documents`, {
          name: item.name, url: item.url, size: item.size, type: item.type,
        });

        toast(appUiText("Resume uploaded"), appUiText("Resume attached successfully."), "success");
        loadData();
      } catch (err) {
        toast(appUiText("Upload failed"), err instanceof Error ? err.message : appUiText("Could not attach resume"), "error");
      } finally {
        setUploadingResume(false);
      }
    },
    [loadData]
  );

  return {
    movingToOnboarding,
    uploadingResume,
    setUploadingResume,
    updateCandidateStage,
    rateCandidate,
    deleteCandidate,
    handleMoveToOnboarding,
    uploadCandidateResume,
  };
}
