import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
<<<<<<< HEAD
import { toast } from "@/components/Toast";
import type { JobStatus, JobStatusFormState } from "../types";

export function useJobStatuses(branchId?: string) {
=======
import { organizationMutation } from "../services/organizationApi";
import { toast } from "@/components/Toast";
import type { JobStatus, JobStatusFormState } from "../types";

export const SEED_JOB_STATUSES: Partial<JobStatus>[] = [
  { name: "Not Employed Yet", code: "not_employed_yet", color: "#f59e0b", sort_order: 1, status: "active" },
  { name: "Employed", code: "employed", color: "#10b981", sort_order: 2, status: "active" },
  { name: "Exited", code: "exited", color: "#64748b", sort_order: 3, status: "active" },
  { name: "Black List", code: "black_list", color: "#ef4444", sort_order: 4, status: "active" },
];

export function useJobStatuses(_branchId?: string) {
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
  const [jobStatuses, setJobStatuses] = useState<JobStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [currentView, setCurrentView] = useState<"list" | "create" | "edit" | "view">("list");
  const [selectedJobStatus, setSelectedJobStatus] = useState<JobStatus | null>(null);

  const fetchJobStatuses = useCallback(async () => {
    setLoading(true);
    try {
<<<<<<< HEAD
      const data = await api.get<JobStatus[]>("/reference/job-statuses");
      setJobStatuses(data || []);
=======
      const data = await api.get<JobStatus[]>("/organization/job-statuses", { signal: AbortSignal.timeout(20000) });
      setJobStatuses(data);
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
    } catch (err) {
      setJobStatuses([]);
      toast("Load Failed", err instanceof Error ? err.message : "Could not load job statuses", "error");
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
      toast("Error", "Job status name is required", "error");
      return;
    }

    setSaving(true);
    try {
<<<<<<< HEAD
      if (selectedJobStatus) {
        await api.patch(`/reference/job-statuses/${encodeURIComponent(selectedJobStatus.id)}`, {
          name: form.name.trim(),
          code: form.code.trim() || form.name.toLowerCase().replace(/\s+/g, "_"),
          color: form.color || "#3b82f6",
          status: form.status,
        });
        toast("Success", "Job status updated successfully", "success");
      } else {
        await api.post("/reference/job-statuses", {
          name: form.name.trim(),
          code: form.code.trim() || form.name.toLowerCase().replace(/\s+/g, "_"),
          color: form.color || "#3b82f6",
          status: form.status,
          sort_order: jobStatuses.length + 1,
        });
        toast("Success", "Job status created successfully", "success");
=======
      const payload = {
        name: form.name.trim(), code: form.code.trim() || form.name.toLowerCase().replace(/\s+/g, "_"),
        color: form.color || "#64748b", status: form.status,
      };
      if (selectedJobStatus) {
        await organizationMutation("patch", `/organization/job-statuses/${selectedJobStatus.id}`, payload);
      } else {
        await organizationMutation("post", "/organization/job-statuses", { ...payload, sort_order: jobStatuses.length + 1 });
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
      }
      toast("Success", "Job status saved", "success");

      await fetchJobStatuses();
      closeForm();
<<<<<<< HEAD
    } catch (err: any) {
      toast("Error", err instanceof Error ? err.message : "Failed to save job status", "error");
=======
    } catch (err) {
      toast("Save Failed", err instanceof Error ? err.message : "Could not save job status", "error");
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (item: JobStatus) => {
    const nextStatus = item.status === "active" ? "disabled" : "active";
    try {
<<<<<<< HEAD
      await api.patch(`/reference/job-statuses/${encodeURIComponent(item.id)}`, { status: nextStatus });
=======
      await organizationMutation("patch", `/organization/job-statuses/${item.id}`, { status: nextStatus });
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
      setJobStatuses((prev) =>
        prev.map((j) => (j.id === item.id ? { ...j, status: nextStatus } : j))
      );
      toast("Success", `Status updated to ${nextStatus}`, "success");
    } catch (err) {
      toast("Update Failed", err instanceof Error ? err.message : "Could not update job status", "error");
    }
  };

  const handleDeleteJobStatus = async (item: JobStatus) => {
    if (!confirm(`Are you sure you want to delete job status "${item.name}"?`)) return;
    try {
<<<<<<< HEAD
      await api.delete(`/reference/job-statuses/${encodeURIComponent(item.id)}`);
=======
      await organizationMutation("delete", `/organization/job-statuses/${item.id}`);
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
      setJobStatuses((prev) => prev.filter((j) => j.id !== item.id));
      toast("Success", "Job status deleted", "success");
    } catch (err) {
      toast("Update Failed", err instanceof Error ? err.message : "Could not update job status", "error");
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
