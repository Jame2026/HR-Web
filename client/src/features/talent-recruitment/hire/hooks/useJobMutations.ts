import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";

interface UseJobMutationsProps {
  actorName: string;
  loadData: () => Promise<void>;
}

export function useJobMutations({ loadData }: UseJobMutationsProps) {
  const [postingJob, setPostingJob] = useState(false);

  const closeJob = useCallback(
    async (id: string) => {
      try {
        await api.patch(`/recruitment/jobs/${id}/status`, { status: "closed" });
      } catch {
        toast("Error", "Failed to close job posting", "error");
        return;
      }
      toast("Job closed", "The job posting has been archived.", "success");
      loadData();
    },
    [loadData]
  );

  const reopenJob = useCallback(
    async (id: string) => {
      try {
        await api.patch(`/recruitment/jobs/${id}/status`, { status: "active" });
      } catch {
        toast("Error", "Failed to reopen job posting", "error");
        return;
      }
      toast("Job reopened", "The job posting is now active.", "success");
      loadData();
    },
    [loadData]
  );

  const deleteJob = useCallback(
    async (id: string, title: string) => {
      if (!confirm(`Move job "${title}" to Recycle Bin? It can be restored anytime.`)) return;
      try {
        await api.delete(`/recruitment/jobs/${id}`);
      } catch {
        toast("Error", "Failed to delete job posting", "error");
        return;
      }
      toast("Moved to Bin", `Job "${title}" sent to Recycle Bin.`, "success");
      loadData();
    },
    [loadData]
  );

  return {
    postingJob,
    setPostingJob,
    closeJob,
    reopenJob,
    deleteJob,
  };
}
