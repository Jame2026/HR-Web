import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { JobStatus, JobStatusFormState } from "../types";

export function useJobStatuses(_branchId?: string) {
  const [jobStatuses, setJobStatuses] = useState<JobStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [currentView, setCurrentView] = useState<"list" | "create" | "edit" | "view">("list");
  const [selectedJobStatus, setSelectedJobStatus] = useState<JobStatus | null>(null);

  const fetchJobStatuses = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<JobStatus[]>("/reference/job-statuses");
      setJobStatuses(data || []);
    } catch (err) {
      console.error("Error fetching job statuses:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchJobStatuses();
  }, [fetchJobStatuses]);

  const openCreate = () => {
    setSelectedJobStatus(null);
    setCurrentView("create");
  };

  const openEdit = (item: JobStatus) => {
    setSelectedJobStatus(item);
    setCurrentView("edit");
  };

  const openView = (item: JobStatus) => {
    setSelectedJobStatus(item);
    setCurrentView("view");
  };

  const closeForm = () => {
    setSelectedJobStatus(null);
    setCurrentView("list");
  };

  const handleSaveJobStatus = async (form: JobStatusFormState) => {
    if (!form.name.trim()) {
      toast(appUiText("Error"), appUiText("Job status name is required"), "error");
      return;
    }

    setSaving(true);
    try {
      if (selectedJobStatus) {
        await api.put(`/reference/job-statuses/${encodeURIComponent(selectedJobStatus.id)}`, {
          name: form.name.trim(),
          code: form.code.trim() || form.name.toLowerCase().replace(/\s+/g, "_"),
          color: form.color || "#3b82f6",
          status: form.status,
        });
        toast(appUiText("Success"), appUiText("Job status updated successfully"), "success");
      } else {
        await api.post("/reference/job-statuses", {
          name: form.name.trim(),
          code: form.code.trim() || form.name.toLowerCase().replace(/\s+/g, "_"),
          color: form.color || "#3b82f6",
          status: form.status,
          sort_order: jobStatuses.length + 1,
        });
        toast(appUiText("Success"), appUiText("Job status created successfully"), "success");
      }

      await fetchJobStatuses();
      closeForm();
    } catch (err: any) {
      toast(appUiText("Error"), err instanceof Error ? err.message : appUiText("Failed to save job status"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: JobStatus) => {
    const nextStatus = item.status === "active" ? "disabled" : "active";
    try {
      await api.put(`/reference/job-statuses/${encodeURIComponent(item.id)}`, { status: nextStatus });
      setJobStatuses((prev) =>
        prev.map((j) => (j.id === item.id ? { ...j, status: nextStatus } : j))
      );
      toast(appUiText("Success"), appUiText("Status updated to {{value0}}", { value0: (nextStatus) }), "success");
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteJobStatus = async (item: JobStatus) => {
    if (!await confirmAction(appUiText("Are you sure you want to delete job status \"{{value0}}\"?", { value0: (item.name) }))) return;
    try {
      await api.delete(`/reference/job-statuses/${encodeURIComponent(item.id)}`);
      setJobStatuses((prev) => prev.filter((j) => j.id !== item.id));
      toast(appUiText("Success"), appUiText("Job status deleted"), "success");
    } catch (err) {
      console.error(err);
    }
  };

  return {
    jobStatuses,
    loading,
    saving,
    currentView,
    selectedJobStatus,
    openCreate,
    openEdit,
    openView,
    closeForm,
    handleSaveJobStatus,
    handleToggleStatus,
    handleDeleteJobStatus,
  };
}
