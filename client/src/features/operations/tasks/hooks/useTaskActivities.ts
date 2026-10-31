import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import type { TaskActivity } from "../types";

export function useTaskActivities() {
  const [activities, setActivities] = useState<TaskActivity[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);

  const fetchActivities = useCallback(async (taskId: string) => {
    setLoadingActivities(true);
    try {
      const data = await api.get<TaskActivity[]>(`/tasks/${encodeURIComponent(taskId)}/activities`);
      setActivities(data);
    } catch { setActivities([]); }
    finally { setLoadingActivities(false); }
  }, []);

  return {
    activities,
    loadingActivities,
    fetchActivities,
  };
}
