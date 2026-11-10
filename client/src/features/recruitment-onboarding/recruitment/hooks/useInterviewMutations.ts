import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";

interface UseInterviewMutationsProps {
  actorName: string;
  loadData: () => Promise<void>;
}

export function useInterviewMutations({ loadData }: UseInterviewMutationsProps) {
  const [schedulingInterview, setSchedulingInterview] = useState(false);
  const [savingFeedback, setSavingFeedback] = useState(false);

  const deleteInterview = useCallback(
    async (id: string) => {
      if (!confirm("Move this interview to Recycle Bin?")) return;
      try {
        await api.delete(`/recruitment/interviews/${encodeURIComponent(id)}`);
      } catch {
        toast("Error", "Failed to delete interview", "error");
        return;
      }
      toast("Interview Deleted", "Interview moved to Recycle Bin.", "success");
      loadData();
    },
    [loadData]
  );

  const handleSaveFeedback = useCallback(
    async (interviewId: string, feedbackNotes: string, feedbackScore: number) => {
      setSavingFeedback(true);
      try {
        await api.patch(`/recruitment/interviews/${encodeURIComponent(interviewId)}/feedback`, {
          feedback: feedbackNotes.trim(),
          score: feedbackScore,
        });
      } catch {
        toast("Error", "Failed to save interview feedback", "error");
        return false;
      } finally {
        setSavingFeedback(false);
      }
      toast("Feedback saved", "Interview marked as completed with score recorded.", "success");
      loadData();
      return true;
    },
    [loadData]
  );

  return {
    schedulingInterview,
    setSchedulingInterview,
    savingFeedback,
    deleteInterview,
    handleSaveFeedback,
  };
}
