import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { startOnboardingForCandidate } from "@/lib/onboardingCandidate";
import type { Candidate, Job, Interview } from "../types";
import { executeSaveJob } from "../utils/jobSaveHelper";
import { dispatchCandidateStageNotification } from "../utils/candidateStageNotificationHelper";

interface UseHireActionsProps {
  actorName: string;
  actorRole: string;
  loadData: () => Promise<void>;
  branches: any[];
  jobs: Job[];
}

export function useHireActions({
  actorName,
  actorRole,
  loadData,
  branches,
  jobs,
}: UseHireActionsProps) {
  const [postingJob, setPostingJob] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [schedulingInterview, setSchedulingInterview] = useState(false);
  const [movingToOnboarding, setMovingToOnboarding] = useState(false);
  const [savingFeedback, setSavingFeedback] = useState(false);

  const handleSaveJob = useCallback(
    async (jobForm: any, editingJob: Job | null) => {
      setPostingJob(true);
      try {
        const ok = await executeSaveJob(jobForm, editingJob, branches);
        if (ok) await loadData();
        return ok;
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to save job posting."), "error");
        return false;
      } finally {
        setPostingJob(false);
      }
    },
    [loadData, branches]
  );

  const closeJob = useCallback(
    async (jobOrId: Job | string) => {
      const id = typeof jobOrId === "string" ? jobOrId : jobOrId?.id;
      if (!id) return;
      try {
        await api.post(`/recruitment/jobs/${id}/status`, { status: "closed" });
      } catch {
        toast(appUiText("Error"), appUiText("Failed to close job posting."), "error");
        return;
      }
      toast(appUiText("Job Closed"), appUiText("Job posting has been closed."), "info");
      await loadData();
    },
    [loadData]
  );

  const reopenJob = useCallback(
    async (jobOrId: Job | string) => {
      try {
        const id = typeof jobOrId === "string" ? jobOrId : jobOrId?.id;
        if (!id) return;
        await api.post(`/recruitment/jobs/${id}/status`, { status: "active" });
        toast(appUiText("Job Reopened"), appUiText("Job posting is now open."), "success");
        await loadData();
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to reopen job."), "error");
      }
    },
    [loadData]
  );

  const deleteJob = useCallback(
    async (jobOrId: Job | string, maybeTitle?: string) => {
      const id = typeof jobOrId === "string" ? jobOrId : jobOrId?.id;
      const title = typeof jobOrId === "string" ? (maybeTitle || "this job posting") : (jobOrId?.title || "this job posting");
      if (!id) return;
      if (!await confirmAction(appUiText("Are you sure you want to delete \"{{value0}}\"?", { value0: (title) }))) return;
      try {
        await api.delete(`/recruitment/jobs/${id}`);
        toast(appUiText("Job Deleted"), appUiText("\"{{value0}}\" moved to trash.", { value0: (title) }), "success");
        await loadData();
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to delete job."), "error");
      }
    },
    [loadData]
  );

  const updateCandidateStage = useCallback(async (candidateId: string, stage: string) => {
    try {
      await api.post(`/recruitment/candidates/${encodeURIComponent(candidateId)}/stage`, { stage });
      if (stage === "hired") {
        await startOnboardingForCandidate(candidateId, actorName);
        toast(appUiText("Enrolled in Onboarding"), appUiText("Candidate moved to Hired and enrolled in Onboarding pipeline."), "success");
      } else {
        toast(appUiText("Stage Updated"), appUiText("Candidate moved to {{value0}}.", { value0: (stage) }), "success");
      }

      // Canonical Notification Engine Dispatch
      await dispatchCandidateStageNotification({
        candidateId,
        stage,
        actorName,
        actorRole,
      });

      await loadData();
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Failed to update stage."), "error");
    }
  }, [loadData, actorName, actorRole]);

  const rateCandidate = useCallback(async (candidateId: string, rating: number) => {
    try {
      await api.post(`/recruitment/candidates/${candidateId}/rating`, { rating });
      toast(appUiText("Rating Saved"), appUiText("Candidate rated {{value0}} stars.", { value0: (rating) }), "success");
      await loadData();
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Failed to rate candidate."), "error");
    }
  }, [loadData]);

  const deleteCandidate = useCallback(async (cOrId: Candidate | string, maybeName?: string) => {
    const id = typeof cOrId === "string" ? cOrId : cOrId?.id;
    const name = typeof cOrId === "string" ? (maybeName || "Candidate") : cOrId?.full_name;
    if (!id) return;
    if (!await confirmAction(appUiText("Are you sure you want to delete \"{{value0}}\"?", { value0: (name) }))) return;
    try {
      await api.delete(`/recruitment/candidates/${id}`);
      toast(appUiText("Candidate Deleted"), appUiText("\"{{value0}}\" moved to trash.", { value0: (name) }), "success");
      await loadData();
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Failed to delete candidate."), "error");
    }
  }, [loadData]);

  const deleteInterview = useCallback(async (iv: Interview) => {
    if (!await confirmAction(appUiText("Are you sure you want to cancel and delete this interview?"))) return;
    try {
      await api.delete(`/recruitment/interviews/${encodeURIComponent(iv.id)}`);
      toast(appUiText("Interview Cancelled"), appUiText("Interview removed."), "success");
      await loadData();
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Failed to delete interview."), "error");
    }
  }, [loadData]);

  return {
    postingJob,
    uploadingResume,
    setUploadingResume,
    schedulingInterview,
    setSchedulingInterview,
    movingToOnboarding,
    setMovingToOnboarding,
    savingFeedback,
    setSavingFeedback,
    handleSaveJob,
    closeJob,
    reopenJob,
    deleteJob,
    updateCandidateStage,
    rateCandidate,
    deleteCandidate,
    deleteInterview,
  };
}
