import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { Employee } from "../types";

interface UseEmployeesSelectionProps {
  pagedEmployees: Employee[];
  actorName: string;
  roleName: string;
  loadEmployees: () => void;
  inviteUser: (email: string, firstName: string, lastName: string, roleName: string, empDisplayName?: string) => Promise<boolean>;
}

export function useEmployeesSelection({
  pagedEmployees,
  actorName,
  roleName,
  loadEmployees,
  inviteUser,
}: UseEmployeesSelectionProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(false);

  const handleSelectAll = useCallback(() => {
    if (selectAll || selectedIds.size > 0) {
      setSelectedIds(new Set());
      setSelectAll(false);
    } else {
      setSelectedIds(new Set(pagedEmployees.map((e) => e.id)));
      setSelectAll(true);
    }
  }, [selectAll, selectedIds.size, pagedEmployees]);

  const handleSelectOne = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const bulkInvite = useCallback(async () => {
    const selected = pagedEmployees.filter((e) => selectedIds.has(e.id));
    const toInvite = selected.filter((e) => !!e.email);

    if (toInvite.length === 0) {
      toast(appUiText("No Email Found"), appUiText("Selected employee(s) have no email address (biometric only)."), "info");
      return;
    }

    let successCount = 0;
    for (const emp of toInvite) {
      if (emp.email) {
        const empDisplayName =
          emp.display_name?.trim() ||
          emp.full_name?.trim() ||
          `${emp.last_name || ""} ${emp.first_name || ""}`.trim();
        const ok = await inviteUser(emp.email, emp.first_name, emp.last_name, emp.role || "", empDisplayName);
        if (ok) successCount++;
      }
    }
    const skipped = selected.length - toInvite.length;
    toast(
      appUiText("Bulk Invites"),
      appUiText("Sent {{value0}} of {{value1}} invites{{value2}}.", { value0: (successCount), value1: (toInvite.length), value2: (skipped > 0 ? ` (${skipped} biometric-only skipped)` : "") }),
      "success"
    );
    setSelectedIds(new Set());
    setSelectAll(false);
  }, [pagedEmployees, selectedIds, inviteUser]);

  const bulkDelete = useCallback(async () => {
    if (!await confirmAction(appUiText("Are you sure you want to delete {{value0}} employees?", { value0: (selectedIds.size) }))) return;
    try {
      const result = await api.post<{ count: number }>("/employees/bulk-delete", {
        ids: Array.from(selectedIds),
      });
      toast(appUiText("Deleted"), appUiText("{{value0}} employees and associated user accounts moved to trash.", { value0: (result.count) }), "success");
      await logActivity({
        module: "employees",
        action: "deleted",
        entityType: "employee",
        actorName,
        actorRole: roleName,
        description: `Bulk deleted ${result.count} employees`,
      });
      setSelectedIds(new Set());
      setSelectAll(false);
      loadEmployees();
    } catch (error) {
      toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to delete selected employees."), "error");
    }
  }, [selectedIds, actorName, roleName, loadEmployees]);

  return {
    selectedIds,
    setSelectedIds,
    selectAll,
    setSelectAll,
    handleSelectAll,
    handleSelectOne,
    bulkInvite,
    bulkDelete,
  };
}
