import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Shift } from "../types";
import { formatDate } from "../utils";

interface UseShiftDuplicateDeleteMutationsProps {
  actorName: string;
  loadData: () => Promise<void>;
  setSubmitting: (v: boolean) => void;
}

export function useShiftDuplicateDeleteMutations({
  actorName,
  loadData,
  setSubmitting,
}: UseShiftDuplicateDeleteMutationsProps) {
  const [selectedShift, setSelectedShift] = useState<Shift | null>(null);
  const [selectedShiftIds, setSelectedShiftIds] = useState<string[]>([]);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [duplicateDate, setDuplicateDate] = useState(formatDate(new Date()));

  const openDuplicateModal = useCallback((shift: Shift) => {
    const nextDay = new Date(shift.shift_date);
    nextDay.setDate(nextDay.getDate() + 1);
    setDuplicateDate(formatDate(nextDay));
    setShowDuplicateModal(true);
  }, []);

  const quickDuplicateToNextDay = useCallback(
    async (shift: Shift, e: React.MouseEvent) => {
      e.stopPropagation();
      const nextDay = new Date(shift.shift_date);
      nextDay.setDate(nextDay.getDate() + 1);
      const targetDate = formatDate(nextDay);

      await api.post("/reference/managed-shifts", {
        name: shift.name,
        branch_id: shift.branch_id || null,
        department: shift.department || null,
        start_time: shift.start_time,
        end_time: shift.end_time,
        shift_date: targetDate,
        capacity: shift.capacity,
        color: shift.color,
        notes: shift.notes,
      });
      toast("Success", `Duplicated "${shift.name}" to ${targetDate}`, "success");
      loadData();
    },
    [loadData]
  );

  const handleDuplicateShift = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedShift) return;
      setSubmitting(true);
      await api.post("/reference/managed-shifts", {
        name: `${selectedShift.name}`,
        branch_id: selectedShift.branch_id || null,
        department: selectedShift.department || null,
        start_time: selectedShift.start_time,
        end_time: selectedShift.end_time,
        shift_date: duplicateDate,
        capacity: selectedShift.capacity,
        color: selectedShift.color,
        notes: selectedShift.notes,
      });

      setSubmitting(false);
      toast("Success", `Shift cloned to ${duplicateDate}`, "success");
      setShowDuplicateModal(false);
      loadData();
    },
    [selectedShift, duplicateDate, setSubmitting, loadData]
  );

  const handleBulkDelete = useCallback(async () => {
    if (selectedShiftIds.length === 0) return;
    if (!window.confirm(`Are you sure you want to delete ${selectedShiftIds.length} selected shift(s)?`)) return;

    setSubmitting(true);
    await api.post("/reference/managed-shifts/bulk-delete", { ids: selectedShiftIds });
    setSubmitting(false);

    toast("Success", `Deleted ${selectedShiftIds.length} shift(s) (moved to Recycle Bin)`, "success");
    setSelectedShiftIds([]);
    setSelectedShift(null);
    loadData();
  }, [selectedShiftIds, setSubmitting, loadData]);

  const handleDeleteShift = useCallback(async () => {
    if (!selectedShift) return;
    setSubmitting(true);
    await api.delete(`/reference/managed-shifts/${selectedShift.id}`);
    setSubmitting(false);

    toast("Success", "Shift deleted (moved to Recycle Bin)", "success");
    setSelectedShift(null);
    setShowDeleteConfirm(false);
    loadData();
  }, [selectedShift, setSubmitting, loadData]);

  return {
    selectedShift,
    setSelectedShift,
    selectedShiftIds,
    setSelectedShiftIds,
    showDuplicateModal,
    setShowDuplicateModal,
    showDeleteConfirm,
    setShowDeleteConfirm,
    duplicateDate,
    setDuplicateDate,
    openDuplicateModal,
    quickDuplicateToNextDay,
    handleDuplicateShift,
    handleBulkDelete,
    handleDeleteShift,
  };
}
