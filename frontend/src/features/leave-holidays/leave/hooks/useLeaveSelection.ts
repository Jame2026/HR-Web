import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import type { LeaveRequest } from "../types";
import { isConfirmedLeaveStatus } from "../utils/leaveDisplayUtils";
import { toast } from "@/components/Toast";

interface UseLeaveSelectionOptions {
  pagedRows: LeaveRequest[];
  isSuperAdmin?: boolean;
  onBulkDelete?: (ids: string[]) => void;
  onBulkApprove?: (ids: string[]) => void;
}

export function useLeaveSelection({
  pagedRows,
  isSuperAdmin,
  onBulkDelete,
  onBulkApprove,
}: UseLeaveSelectionOptions) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(
    (checked: boolean) => {
      if (checked) {
        setSelectedIds(new Set(pagedRows.map((r) => r.id)));
      } else {
        setSelectedIds(new Set());
      }
    },
    [pagedRows]
  );

  const handleTriggerBulkDelete = useCallback(() => {
    if (!onBulkDelete || selectedIds.size === 0) return;
    if (!isSuperAdmin) {
      const hasProtected = pagedRows.some((r) => selectedIds.has(r.id) && isConfirmedLeaveStatus(r.status));
      if (hasProtected) {
        toast.warning(appUiText("Only Super Admin can delete approved or recorded leave requests. Please deselect them first."));
        return;
      }
    }
    onBulkDelete(Array.from(selectedIds));
    setSelectedIds(new Set());
  }, [onBulkDelete, selectedIds, isSuperAdmin, pagedRows]);

  const handleTriggerBulkApprove = useCallback(() => {
    if (!onBulkApprove || selectedIds.size === 0) return;
    onBulkApprove(Array.from(selectedIds));
    setSelectedIds(new Set());
  }, [onBulkApprove, selectedIds]);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  return {
    selectedIds,
    handleToggleSelect,
    handleSelectAll,
    handleTriggerBulkDelete,
    handleTriggerBulkApprove,
    handleClearSelection,
  };
}
