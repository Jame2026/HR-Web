import { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Employee } from "@/features/time-attendance/leave/types";
import {
  type LeaveApprovalFlowStep,
  DEFAULT_SAMPLE_STEPS,
  getStoredTableSteps,
  saveStoredTableSteps,
  fetchLeaveApprovalFlowFromDb,
  saveLeaveApprovalFlowToDb,
} from "@/features/time-attendance/leave/services/leaveApprovalGroupService";

export function useBranchApprovalFlow(branchId: string, branchName: string = "Business Unit") {
  // Use only the transient cache; persisted flow data is fetched from the API below.
  const [steps, setSteps] = useState<LeaveApprovalFlowStep[]>(() =>
    getStoredTableSteps(branchId, branchName)
  );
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
  }, [branchId]);

  const handleOpenAddStep = () => {
    setEditingStepIndex(null);
    setIsStepModalOpen(true);
  };

  const handleOpenEditStep = (index: number) => {
    setEditingStepIndex(index);
    setIsStepModalOpen(true);
  };

  const handleSaveStep = (step: LeaveApprovalFlowStep) => {
    setSteps((prev) => {
      let updated: LeaveApprovalFlowStep[];
      if (editingStepIndex !== null && editingStepIndex >= 0 && editingStepIndex < prev.length) {
        updated = prev.map((s, i) => (i === editingStepIndex ? step : s));
      } else {
        updated = [...prev, step];
      }
      // Re-normalize prefixes
      updated = updated.map((st, i) => ({
        ...st,
        conditionPrefix: (i === 0 ? "" : (st.conditionPrefix === "AND" || st.approvalCondition === "AND" ? "AND" : "OR")) as "OR" | "AND" | "",
      }));
      saveStoredTableSteps(updated, branchId, branchName);
      saveLeaveApprovalFlowToDb(updated, branchId, branchName, false).catch(() => {});
      return updated;
    });
    setIsStepModalOpen(false);
    setEditingStepIndex(null);
  };

  const handleDeleteStep = (index: number) => {
    setSteps((prev) => {
      const updated: LeaveApprovalFlowStep[] = prev.filter((_, i) => i !== index).map((st, i) => ({
        ...st,
        conditionPrefix: (i === 0 ? "" : (st.conditionPrefix === "AND" || st.approvalCondition === "AND" ? "AND" : "OR")) as "OR" | "AND" | "",
      }));
      saveStoredTableSteps(updated, branchId, branchName);
      saveLeaveApprovalFlowToDb(updated, branchId, branchName, false).catch(() => {});
      return updated;
    });
  };

  const handleResetDefault = async () => {
    setSteps(DEFAULT_SAMPLE_STEPS);
    saveStoredTableSteps(DEFAULT_SAMPLE_STEPS, branchId, branchName);
    await saveLeaveApprovalFlowToDb(DEFAULT_SAMPLE_STEPS, branchId, branchName, false);
    setSavedToast("Reset to default approval flow successfully.");
    setTimeout(() => setSavedToast(null), 3000);
  };

  const handleSave = async () => {
    saveStoredTableSteps(steps, branchId, branchName);
    const ok = await saveLeaveApprovalFlowToDb(steps, branchId, branchName, false);
    if (ok) {
      setSavedToast(`Approval flow for "${branchName}" saved to database successfully.`);
    } else {
      setSavedToast(`Approval flow for "${branchName}" saved successfully.`);
    }
    setTimeout(() => setSavedToast(null), 3000);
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
