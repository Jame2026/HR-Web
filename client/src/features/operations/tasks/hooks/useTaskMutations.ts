import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Task, FormState, Employee } from "../types";
import { notifyTaskAssignees } from "../taskUtils";

interface UseTaskMutationsProps {
  currentEmployeeId: string | null;
  employees: Employee[];
  fetchTasks: () => Promise<void>;
}

export function useTaskMutations({
  currentEmployeeId,
  employees,
  fetchTasks,
}: UseTaskMutationsProps) {
  const [saving, setSaving] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [checkInOutTask, setCheckInOutTask] = useState<{
    task: Task;
    mode: "check_in" | "check_out";
  } | null>(null);

  const handleStatusChange = useCallback(
    async (task: Task, newStatus: Task["status"]) => {
      if (task.status === newStatus) return;
      try {
        await api.patch(`/tasks/${encodeURIComponent(task.id)}/status`, { status: newStatus });

        if (newStatus === "done") {
          toast("Task completed", `"${task.title}" has been marked as completed.`, "success");
        }
        await fetchTasks();
      } catch {
        toast("Error", "Failed to update task status", "error");
      }
    },
    [fetchTasks]
  );

  const handleSaveTask = useCallback(
    async (
      form: FormState & {
        work_address?: string | null;
        work_lat?: number | null;
        work_lng?: number | null;
        work_accuracy_m?: number | null;
      },
      editId?: string
    ) => {
      setSaving(true);
      try {
        const payload = {
          title: form.title.trim(),
          description: form.description.trim() || null,
          assigned_to: form.assigned_to,
          status: form.status,
          priority: form.priority,
          due_date: form.due_date || null,
          is_outside_work: form.is_outside_work,
          work_address: form.is_outside_work ? form.work_address || null : null,
          work_lat: form.is_outside_work ? form.work_lat || null : null,
          work_lng: form.is_outside_work ? form.work_lng || null : null,
          work_accuracy_m: form.is_outside_work ? form.work_accuracy_m || null : null,
        };

        if (editId) {
          await api.patch(`/tasks/${encodeURIComponent(editId)}`, payload);
          toast("Task updated", `"${form.title}" has been saved.`, "success");
        } else {
          const data = await api.post<Task>("/tasks", payload);

          if (data?.id) {
            if (form.assigned_to) {
              await notifyTaskAssignees({
                employeeIds: [form.assigned_to],
                employees,
                actorUserId: currentEmployeeId,
                title: "New Task Assigned",
                message: `You have been assigned: "${form.title}"`,
                entityId: data.id,
              });
            }
          }
          toast("Task created", `"${form.title}" has been created.`, "success");
        }

        setShowCreateModal(false);
        setEditingTask(null);
        await fetchTasks();
      } catch {
        toast("Error", "Failed to save task", "error");
      } finally {
        setSaving(false);
      }
    },
    [currentEmployeeId, employees, fetchTasks]
  );

  const handleDeleteTask = useCallback(
    async (taskId: string) => {
      try {
        await api.delete(`/tasks/${encodeURIComponent(taskId)}`);

        toast("Deleted", "Task moved to recycle bin", "success");
        setDeletingTask(null);
        setSelectedTask(null);
        await fetchTasks();
      } catch {
        toast("Error", "Failed to delete task", "error");
      }
    },
    [fetchTasks]
  );

  return {
    saving,
    selectedTask,
    setSelectedTask,
    editingTask,
    setEditingTask,
    deletingTask,
    setDeletingTask,
    showCreateModal,
    setShowCreateModal,
    checkInOutTask,
    setCheckInOutTask,
    handleStatusChange,
    handleSaveTask,
    handleDeleteTask,
  };
}
