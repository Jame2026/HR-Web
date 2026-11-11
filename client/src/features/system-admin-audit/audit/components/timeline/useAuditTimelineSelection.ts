import { useState } from "react";
import type { AuditLog } from "../../types";

interface UseAuditTimelineSelectionProps {
  pagedLogs: AuditLog[];
  selectedIds: Set<string>;
  selectAll: (ids: string[]) => void;
  clearSelection: () => void;
  onDeleteLogs: (ids: string[]) => Promise<void>;
}

export function useAuditTimelineSelection({
  pagedLogs,
  selectedIds,
  selectAll,
  clearSelection,
  onDeleteLogs,
}: UseAuditTimelineSelectionProps) {
  const [logToDelete, setLogToDelete] = useState<AuditLog | null>(null);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isAllPageSelected =
    pagedLogs.length > 0 && pagedLogs.every((l) => selectedIds.has(l.id));
  const isSomePageSelected =
    pagedLogs.some((l) => selectedIds.has(l.id)) && !isAllPageSelected;

  const handleToggleSelectPage = () => {
    if (isAllPageSelected) {
      const next = new Set(selectedIds);
      pagedLogs.forEach((l) => next.delete(l.id));
      selectAll(Array.from(next));
    } else {
      const next = new Set(selectedIds);
      pagedLogs.forEach((l) => next.add(l.id));
      selectAll(Array.from(next));
    }
  };

  const confirmSingleDelete = async () => {
    if (!logToDelete) return;
    setIsDeleting(true);
    try {
      await onDeleteLogs([logToDelete.id]);
      const next = new Set(selectedIds);
      next.delete(logToDelete.id);
      selectAll(Array.from(next));
      setLogToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setIsDeleting(true);
    try {
      await onDeleteLogs(Array.from(selectedIds));
      clearSelection();
      setShowBulkDeleteModal(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    logToDelete,
    setLogToDelete,
    showBulkDeleteModal,
    setShowBulkDeleteModal,
    isDeleting,
    isAllPageSelected,
    isSomePageSelected,
    handleToggleSelectPage,
    confirmSingleDelete,
    confirmBulkDelete,
  };
}
