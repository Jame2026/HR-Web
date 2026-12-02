import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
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
        await api.post(`/recruitment/jobs/${id}/status`, { status: "closed" });
      } catch {
        toast(appUiText("Error"), appUiText("Failed to close job posting"), "error");
        return;
      }
      toast(appUiText("Job closed"), appUiText("The job posting has been archived."), "success");
      loadData();
    },
    [loadData]
  );

  const reopenJob = useCallback(
    async (id: string) => {
      try {
        await api.post(`/recruitment/jobs/${id}/status`, { status: "active" });
      } catch {
        toast(appUiText("Error"), appUiText("Failed to reopen job posting"), "error");
        return;
      }
      toast(appUiText("Job reopened"), appUiText("The job posting is now active."), "success");
      loadData();
    },
    [loadData]
  );

  const deleteJob = useCallback(
    async (id: string, title: string) => {
      if (!await confirmAction(appUiText("Move job \"{{value0}}\" to Recycle Bin? It can be restored anytime.", { value0: (title) }))) return;
      try {
        await api.delete(`/recruitment/jobs/${id}`);
      } catch {
        toast(appUiText("Error"), appUiText("Failed to delete job posting"), "error");
        return;
      }
      toast(appUiText("Moved to Bin"), appUiText("Job \"{{value0}}\" sent to Recycle Bin.", { value0: (title) }), "success");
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
