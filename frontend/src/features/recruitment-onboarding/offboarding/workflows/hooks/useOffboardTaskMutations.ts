import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import type { AddTaskForm } from "../types";
import { recordTable } from "@/shared/api/recordTable";

interface UseOffboardTaskMutationsProps {
  loadData: () => Promise<void>;
}

export function useOffboardTaskMutations({ loadData }: UseOffboardTaskMutationsProps) {
  const [taskModal, setTaskModal] = useState<{ open: boolean; offboardingId: string | null }>({
    open: false,
    offboardingId: null,
  });

  const [newTaskForm, setNewTaskForm] = useState<AddTaskForm>({
    title: "",
    type: "IT",
    assignee: "IT Team",
    due_date: "",
  });

  const [submittingTask, setSubmittingTask] = useState(false);

  const toggleTask = useCallback(
    async (taskId: string, currentStatus: string) => {
      const next = currentStatus === "completed" ? "pending" : "completed";
      const { error } = await recordTable("offboarding_tasks").update({ status: next }).eq("id", taskId);
      if (error) {
        toast(appUiText("Error"), appUiText("Failed to update task"), "error");
        return;
      }
      toast(next === "completed" ? appUiText("Task Completed") : appUiText("Task Reopened"), "", "success");
      loadData();
    },
    [loadData]
  );

  const handleAddTask = useCallback(
    async (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!taskModal.offboardingId || !newTaskForm.title.trim() || submittingTask) return;
      setSubmittingTask(true);

      const { error } = await recordTable("offboarding_tasks").insert([
        {
          offboarding_id: taskModal.offboardingId,
          title: newTaskForm.title.trim(),
          type: newTaskForm.type,
          assignee: newTaskForm.assignee.trim(),
          due_date: newTaskForm.due_date || null,
          status: "pending",
        },
      ]);

      setSubmittingTask(false);
      if (error) {
        toast(appUiText("Error"), appUiText("Failed to add task"), "error");
        return;
      }
      toast(appUiText("Task Added"), appUiText("Exit checklist task added successfully."), "success");
      setTaskModal({ open: false, offboardingId: null });
      setNewTaskForm({ title: "", type: "IT", assignee: "IT Team", due_date: "" });
      loadData();
    },
    [taskModal.offboardingId, newTaskForm, submittingTask, loadData]
  );

  return {
    taskModal,
    setTaskModal,
    newTaskForm,
    setNewTaskForm,
    submittingTask,
    toggleTask,
    handleAddTask,
  };
}
