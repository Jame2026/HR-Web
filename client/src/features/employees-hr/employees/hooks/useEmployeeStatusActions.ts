import { useCallback, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { formatKhmerFullName } from "../nameUtils";
import type { Employee } from "../types";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";

export function useEmployeeStatusActions({ actorName, roleName, loadEmployees }: { actorName: string; roleName: string; loadEmployees: () => void }) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const deleteEmployee = useCallback(
    async (emp: Employee) => {
      const empName = formatKhmerFullName(emp);
      if (!confirm(`Are you sure you want to delete ${empName}?`)) return;
      setDeletingId(emp.id);
      try {
        const now = new Date().toISOString();
        const { error } = await updateEmployee(emp.id, { deleted_at: now, deleted_by: actorName || "Admin" });

        if (error) throw error;

        if (emp.email) {
          const normEmail = emp.email.trim().toLowerCase();
          await api.post("/auth/admin/roles", { action: "delete_assignment", email: normEmail });
        }

        toast("Deleted", `${empName} removed and deleted from user management.`, "success");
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
        toast("Error", err.message || "Failed to delete employee.", "error");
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

      if (!confirm(`Are you sure you want to ${actionLabel} ${emp.last_name || ""} ${emp.first_name || ""}?`)) return;

      try {
        await api.patch(`/employees/${emp.id}/status`, { status: newStatus });

        toast(
          "Status Updated",
          `${emp.last_name || ""} ${emp.first_name || ""} is now ${newStatus}.`,
          "success"
        );
        loadEmployees();
      } catch (err: any) {
        toast("Error", err.message || `Failed to ${actionLabel} employee.`, "error");
      }
    },
    [loadEmployees]
  );

  const deactivateEmployee = useCallback(
    async (emp: Employee) => {
      const isCurrentlyDeactivated = emp.status === "inactive" || emp.status === "exited";
      const newStatus = isCurrentlyDeactivated ? "active" : "inactive";
      const actionLabel = isCurrentlyDeactivated ? "activate" : "deactivate";

      if (!confirm(`Are you sure you want to ${actionLabel} ${emp.last_name || ""} ${emp.first_name || ""}?`)) return;

      try {
        await api.patch(`/employees/${emp.id}/status`, { status: newStatus });

        toast(
          "Status Updated",
          `${emp.last_name || ""} ${emp.first_name || ""} has been ${newStatus === "active" ? "activated" : "deactivated"}.`,
          "success"
        );
        loadEmployees();
      } catch (err: any) {
        toast("Error", err.message || `Failed to ${actionLabel} employee.`, "error");
      }
    },
    [loadEmployees]
  );

  return { deletingId, deleteEmployee, disableEmployee, deactivateEmployee };
}
