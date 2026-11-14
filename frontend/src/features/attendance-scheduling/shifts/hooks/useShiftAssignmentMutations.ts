import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Shift } from "../types";

interface UseShiftAssignmentMutationsProps {
  actorName: string;
  selectedShift: Shift | null;
  loadData: () => Promise<void>;
  setSubmitting: (v: boolean) => void;
}

export function useShiftAssignmentMutations({
  actorName,
  selectedShift,
  loadData,
  setSubmitting,
}: UseShiftAssignmentMutationsProps) {
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignEmployeeIds, setAssignEmployeeIds] = useState<string[]>([]);
  const [assignSearch, setAssignSearch] = useState("");
  const [assignDeptFilter, setAssignDeptFilter] = useState("all");

  const handleAssign = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedShift || assignEmployeeIds.length === 0) return;
      setSubmitting(true);

      const idsToAssign = assignEmployeeIds;
      await api.post(`/reference/managed-shifts/${selectedShift.id}/assignments`, { employeeIds: idsToAssign });
      setSubmitting(false);
      toast(appUiText("Success"), appUiText("{{value0}} staff member{{value1}} scheduled!", { value0: (idsToAssign.length), value1: (idsToAssign.length === 1 ? "" : "s") }), "success");
      setAssignEmployeeIds([]);
      setShowAssignModal(false);
      loadData();
    },
    [selectedShift, assignEmployeeIds, setSubmitting, loadData]
  );

  const removeAssignment = useCallback(
    async (assignId: string) => {
      await api.delete(`/reference/managed-shifts/assignments/${assignId}`);
      toast(appUiText("Success"), appUiText("Staff removed from shift (moved to Recycle Bin)"), "success");
      loadData();
    },
    [loadData]
  );

  return {
    showAssignModal,
    setShowAssignModal,
    assignEmployeeIds,
    setAssignEmployeeIds,
    assignSearch,
    setAssignSearch,
    assignDeptFilter,
    setAssignDeptFilter,
    handleAssign,
    removeAssignment,
  };
}
