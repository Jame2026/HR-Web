import { useState, useCallback } from "react";
import { updateEmployee } from "@/features/workforce/employees/services/employeeService";
import { toast } from "@/components/Toast";
import type { Employee } from "../types";

interface UseOrgChartMutationsProps {
  canEditManager: boolean;
  loadEmployees: () => Promise<void>;
}

export function useOrgChartMutations({
  canEditManager,
  loadEmployees,
}: UseOrgChartMutationsProps) {
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [editManagerModal, setEditManagerModal] = useState(false);
  const [newManagerId, setNewManagerId] = useState("");
  const [saving, setSaving] = useState(false);

  const handleUpdateManager = useCallback(async () => {
    if (!selectedEmployee || !canEditManager) return;
    setSaving(true);
    const managerId = newManagerId === "none" ? null : newManagerId || null;
    try {
      const { error } = await updateEmployee(selectedEmployee.id, { reports_to: managerId });
      if (error) throw new Error(error.message);
      toast("Success", "Reporting relationship updated", "success");
      setEditManagerModal(false);
      setSelectedEmployee(null);
      setNewManagerId("");
      await loadEmployees();
    } catch (error) {
      toast("Error", error instanceof Error ? error.message : "Failed to update reporting manager", "error");
    } finally {
      setSaving(false);
    }
  }, [selectedEmployee, canEditManager, newManagerId, loadEmployees]);

  const openEditManager = useCallback((emp: Employee) => {
    setSelectedEmployee(emp);
    setNewManagerId(emp.reports_to || "none");
    setEditManagerModal(true);
  }, []);

  return {
    selectedEmployee,
    setSelectedEmployee,
    editManagerModal,
    setEditManagerModal,
    newManagerId,
    setNewManagerId,
    saving,
    handleUpdateManager,
    openEditManager,
  };
}
