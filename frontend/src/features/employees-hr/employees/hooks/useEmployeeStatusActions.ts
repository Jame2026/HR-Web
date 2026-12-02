import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import type { Employee } from "../types";

export function useEmployeeStatusActions({ actorName, roleName, loadEmployees }: { actorName: string; roleName: string; loadEmployees: () => void }) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const deleteEmployee = useCallback(
    async (emp: Employee) => {
      const empName = formatKhmerFullName(emp);
      if (!await confirmAction(appUiText("Are you sure you want to delete {{value0}}?", { value0: (empName) }))) return;
      setDeletingId(emp.id);
      try {
        await api.post("/employees/bulk-delete", { ids: [emp.id] });

        toast(appUiText("Deleted"), appUiText("{{value0}} removed and deleted from user management.", { value0: (empName) }), "success");
        await logActivity({
          module: "employees",
          action: "deleted",
          entityType: "employee",
          entityId: emp.id,
          actorName,
          actorRole: roleName,
          description: `Deleted employee ${empName}`,
        });
        loadEmployees();
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.status === 404) {
          toast(appUiText("Already removed"), appUiText("This employee is no longer active and has been refreshed from the directory."), "info");
          loadEmployees();
        } else {
          toast(appUiText("Error"), err.message || appUiText("Failed to delete employee."), "error");
        }
      } finally {
        setDeletingId(null);
      }
    },
    [actorName, roleName, loadEmployees]
  );

  const disableEmployee = useCallback(
    async (emp: Employee) => {
      const isCurrentlyDisabled = emp.status === "suspended" || emp.status === "inactive";
      const newStatus = isCurrentlyDisabled ? "active" : "suspended";
      const actionLabel = isCurrentlyDisabled ? "enable" : "disable";

      if (!await confirmAction(appUiText("Are you sure you want to {{value0}} {{value1}} {{value2}}?", { value0: (actionLabel), value1: (emp.last_name || ""), value2: (emp.first_name || "") }))) return;

      try {
        await api.post(`/employees/${emp.id}/status`, { status: newStatus });

        toast(
          appUiText("Status Updated"),
          appUiText("{{value0}} {{value1}} is now {{value2}}.", { value0: (emp.last_name || ""), value1: (emp.first_name || ""), value2: (newStatus) }),
          "success"
        );
        loadEmployees();
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to {{value0}} employee.", { value0: (actionLabel) }), "error");
      }
    },
    [loadEmployees]
  );

  const deactivateEmployee = useCallback(
    async (emp: Employee) => {
      const isCurrentlyDeactivated = emp.status === "inactive" || emp.status === "exited";
      const newStatus = isCurrentlyDeactivated ? "active" : "inactive";
      const actionLabel = isCurrentlyDeactivated ? "activate" : "deactivate";

      if (!await confirmAction(appUiText("Are you sure you want to {{value0}} {{value1}} {{value2}}?", { value0: (actionLabel), value1: (emp.last_name || ""), value2: (emp.first_name || "") }))) return;

      try {
        await api.post(`/employees/${emp.id}/status`, { status: newStatus });

        toast(
          appUiText("Status Updated"),
          appUiText("{{value0}} {{value1}} has been {{value2}}.", { value0: (emp.last_name || ""), value1: (emp.first_name || ""), value2: (newStatus === "active" ? "activated" : "deactivated") }),
          "success"
        );
        loadEmployees();
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to {{value0}} employee.", { value0: (actionLabel) }), "error");
      }
    },
    [loadEmployees]
  );

  return { deletingId, deleteEmployee, disableEmployee, deactivateEmployee };
}
