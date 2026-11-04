<<<<<<< HEAD
import { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
=======
import { useState, useEffect, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
import type { Employee } from "@/features/time-attendance/leave/types";
import {
  type LeaveApprovalFlowStep,
  DEFAULT_SAMPLE_STEPS,
  getStoredTableSteps,
  fetchLeaveApprovalFlowFromDb,
  saveLeaveApprovalFlowToDb,
} from "@/features/time-attendance/leave/services/leaveApprovalGroupService";

export function useBranchApprovalFlow(branchId: string, branchName: string = "Business Unit") {
  // Use only the transient cache; persisted flow data is fetched from the API below.
  const [steps, setSteps] = useState<LeaveApprovalFlowStep[]>(() =>
    getStoredTableSteps(branchId, branchName)
  );
  const savePending = useRef(false);
  const currentBranch = useRef(branchId);
  currentBranch.current = branchId;
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  // Modal state for adding/editing steps
  const [isStepModalOpen, setIsStepModalOpen] = useState(false);
  const [editingStepIndex, setEditingStepIndex] = useState<number | null>(null);

  // Sync steps whenever branchId or branchName changes
  useEffect(() => {
    setSteps(getStoredTableSteps(branchId, branchName));
    let active = true;
    fetchLeaveApprovalFlowFromDb(branchId, branchName).then((dbSteps) => {
      if (active && dbSteps) {
        setSteps(dbSteps);
      }
    });
    return () => {
      active = false;
    };
  }, [branchId, branchName]);

  // Load employee list in background for modal auto-completion
  useEffect(() => {
<<<<<<< HEAD
    let isMounted = true;
    const query = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
    api.get<Employee[]>(`/employees/directory${query}`)
      .then((data) => { if (isMounted) setEmployees(data); })
      .catch((error) => {
        console.error("Could not load employees for branch approval flow:", error);
        if (isMounted) setEmployees([]);
      });

    return () => {
      isMounted = false;
    };
=======
    const controller = new AbortController();
    setEmployees([]);
    api.get<Employee[]>(`/employees/directory?branchId=${encodeURIComponent(branchId)}`, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setEmployees(result); })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) toast("Load Failed", error instanceof Error ? error.message : "Could not load employees", "error");
      });
    return () => controller.abort();
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
  }, [branchId]);

  const handleOpenAddStep = () => {
    setEditingStepIndex(null);
    setIsStepModalOpen(true);
  };

  const handleOpenEditStep = (index: number) => {
    setEditingStepIndex(index);
    setIsStepModalOpen(true);
  };

  const persistSteps = async (updated: LeaveApprovalFlowStep[]) => {
    if (savePending.current) return false;
    savePending.current = true;
    try {
      const ok = await saveLeaveApprovalFlowToDb(updated, branchId, branchName, false);
      if (!ok) {
        toast("Save Failed", "Approval flow was not saved. Check your access and try again.", "error");
        return false;
      }
      if (currentBranch.current !== branchId) return false;
      setSteps(updated);
      return true;
    } finally {
      savePending.current = false;
    }
  };

  const normalizeSteps = (items: LeaveApprovalFlowStep[]) => items.map((step, index) => ({
    ...step,
    conditionPrefix: (index === 0 ? "" : (step.conditionPrefix === "AND" || step.approvalCondition === "AND" ? "AND" : "OR")) as "OR" | "AND" | "",
  }));

  const handleSaveStep = async (step: LeaveApprovalFlowStep) => {
    const updated = editingStepIndex !== null && editingStepIndex >= 0 && editingStepIndex < steps.length
      ? steps.map((item, index) => index === editingStepIndex ? step : item) : [...steps, step];
    if (await persistSteps(normalizeSteps(updated))) {
      setIsStepModalOpen(false);
      setEditingStepIndex(null);
    }
  };

  const handleDeleteStep = async (index: number) => {
    await persistSteps(normalizeSteps(steps.filter((_, itemIndex) => itemIndex !== index)));
  };

  const handleResetDefault = async () => {
    if (await persistSteps(DEFAULT_SAMPLE_STEPS)) {
      setSavedToast("Reset to default approval flow successfully.");
      setTimeout(() => setSavedToast(null), 3000);
    }
  };

  const handleSave = async () => {
    if (await persistSteps(steps)) {
      setSavedToast(`Approval flow for "${branchName}" saved to database successfully.`);
      setTimeout(() => setSavedToast(null), 3000);
    }
  };

  const closeStepModal = () => {
    setIsStepModalOpen(false);
  };

  return {
    steps,
    employees,
    savedToast,
    isStepModalOpen,
    editingStepIndex,
    handleOpenAddStep,
    handleOpenEditStep,
    handleSaveStep,
    handleDeleteStep,
    handleResetDefault,
    handleSave,
    closeStepModal,
  };
}
