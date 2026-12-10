import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { EmployeeType, EmployeeTypeFormState } from "../types";

export function useEmployeeTypes(_branchId?: string) {
  const [employeeTypes, setEmployeeTypes] = useState<EmployeeType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentView, setCurrentView] = useState<"list" | "create" | "edit" | "view">("list");
  const [selectedEmployeeType, setSelectedEmployeeType] = useState<EmployeeType | null>(null);

  const fetchEmployeeTypes = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<EmployeeType[]>("/reference/employee-types");
      setEmployeeTypes(data);
    } catch (err) {
      console.error("Error fetching employee types:", err);
      toast(appUiText("Could not load employee types"), appUiText("Please try again."), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchEmployeeTypes(); }, [fetchEmployeeTypes]);

  const openCreate = () => { setSelectedEmployeeType(null); setCurrentView("create"); };
  const openEdit = (pos: EmployeeType) => { setSelectedEmployeeType(pos); setCurrentView("edit"); };
  const openView = (pos: EmployeeType) => { setSelectedEmployeeType(pos); setCurrentView("view"); };
  const closeForm = () => { setSelectedEmployeeType(null); setCurrentView("list"); };

  const handleSaveEmployeeType = async (form: EmployeeTypeFormState) => {
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), status: form.status };
      if (selectedEmployeeType && (currentView === "edit" || currentView === "create")) {
        await api.put(`/organization/employee-types/${selectedEmployeeType.id}`, payload);
        toast(appUiText("Employee type \"{{value0}}\" updated", { value0: (form.name) }), "success");
      } else {
        await api.post("/organization/employee-types", { ...payload, sort_order: employeeTypes.length });
        toast(appUiText("Employee type \"{{value0}}\" created", { value0: (form.name) }), "success");
      }
      closeForm();
      await fetchEmployeeTypes();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to save employee type"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (pos: EmployeeType) => {
    const nextStatus = pos.status === "disabled" ? "active" : "disabled";
    try {
      await api.put(`/organization/employee-types/${pos.id}`, { status: nextStatus });
      toast(appUiText("Employee type \"{{value0}}\" is now {{value1}}", { value0: (pos.name), value1: (nextStatus) }), "success");
      await fetchEmployeeTypes();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to update employee type"), "error");
    }
  };

  const handleDeleteEmployeeType = async (pos: EmployeeType) => {
    if (!await confirmAction(appUiText("Delete employee type \"{{value0}}\"?", { value0: (pos.name) }))) return;
    try {
      await api.delete(`/organization/employee-types/${pos.id}`);
      toast(appUiText("Employee type \"{{value0}}\" deleted", { value0: (pos.name) }), "success");
      await fetchEmployeeTypes();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to delete employee type"), "error");
    }
  };

  return { employeeTypes, loading, saving, currentView, selectedEmployeeType, openCreate, openEdit, openView, closeForm, handleSaveEmployeeType, handleToggleStatus, handleDeleteEmployeeType };
}
