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
      toast("No Email Found", "Selected employee(s) have no email address (biometric only).", "info");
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
      "Bulk Invites",
      `Sent ${successCount} of ${toInvite.length} invites${skipped > 0 ? ` (${skipped} biometric-only skipped)` : ""}.`,
      "success"
    );
    setSelectedIds(new Set());
    setSelectAll(false);
  }, [pagedEmployees, selectedIds, inviteUser]);

  const bulkDelete = useCallback(async () => {
    if (!confirm(`Are you sure you want to delete ${selectedIds.size} employees?`)) return;
    try {
      const result = await api.post<{ count: number }>("/employees/bulk-delete", {
        ids: Array.from(selectedIds),
      });
      toast("Deleted", `${result.count} employees and associated user accounts moved to trash.`, "success");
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
      toast("Error", error instanceof Error ? error.message : "Failed to delete selected employees.", "error");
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
