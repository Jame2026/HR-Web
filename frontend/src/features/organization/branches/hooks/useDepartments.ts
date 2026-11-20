import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Department, DepartmentFormState } from "../types";

export interface HeadOfDepartmentOption {
  id: string;
  name: string;
  role?: string;
  avatar_url?: string;
}

export function useDepartments(branchId?: string) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState<HeadOfDepartmentOption[]>([]);

  // Navigation State: 'list' | 'create' | 'edit' | 'view'
  const [currentView, setCurrentView] = useState<"list" | "create" | "edit" | "view">("list");
  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);

  const fetchEmployees = useCallback(async () => {
    try {
      const data = await api.get<Array<{ id: string; first_name: string; last_name: string; role?: string; avatar_url?: string }>>("/employees/directory");
      if (data) {
        setEmployees(data.map((e) => ({
            id: e.id,
            name: `${e.last_name} ${e.first_name}`.trim(),
            role: e.role,
            avatar_url: e.avatar_url,
        })));
      }
    } catch (err) {
      console.error("Error fetching employees for department head:", err);
    }
  }, []);

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const query = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
      const data = await api.get<Department[]>(`/reference/departments${query}`);
      setDepartments(data);
    } catch (err) {
      console.error("Error fetching departments:", err);
      toast(appUiText("Could not load departments"), appUiText("Please try again."), "error");
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    fetchDepartments();
    fetchEmployees();
  }, [fetchDepartments, fetchEmployees]);

  const openCreate = () => {
    setSelectedDepartment(null);
    setCurrentView("create");
  };

  const openEdit = (dept: Department) => {
    setSelectedDepartment(dept);
    setCurrentView("edit");
  };

  const openView = (dept: Department) => {
    setSelectedDepartment(dept);
    setCurrentView("view");
  };

  const closeForm = () => {
    setSelectedDepartment(null);
    setCurrentView("list");
  };

  const handleSaveDepartment = async (form: DepartmentFormState) => {
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        parent_department_id: form.parent_department_id || null,
        parent_department_name: form.parent_department_name || null,
        head_of_department_id: form.head_of_department_id || null,
        head_of_department_name: form.head_of_department_name || null,
        sort_order: parseInt(String(form.sort_order), 10) || 0,
        status: form.status,
      };

      if (selectedDepartment && (currentView === "edit" || currentView === "create")) {
        await api.put(`/organization/departments/${selectedDepartment.id}`, payload);
        toast(appUiText("Department \"{{value0}}\" updated", { value0: (form.name) }), "success");
      } else {
        await api.post("/organization/departments", payload);
        toast(appUiText("Department \"{{value0}}\" created", { value0: (form.name) }), "success");
      }

      closeForm();
      await fetchDepartments();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to save department"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (dept: Department) => {
    const nextStatus = dept.status === "disabled" ? "active" : "disabled";
    try {
      await api.put(`/organization/departments/${dept.id}`, { status: nextStatus });
      toast(appUiText("Department \"{{value0}}\" is now {{value1}}", { value0: (dept.name), value1: (nextStatus) }), "success");
      await fetchDepartments();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to update department"), "error");
    }
  };

  const handleDeleteDepartment = async (dept: Department) => {
    if (!await confirmAction(appUiText("Delete department \"{{value0}}\"?", { value0: (dept.name) }))) return;

    try {
      await api.delete(`/organization/departments/${dept.id}`);
      toast(appUiText("Department \"{{value0}}\" deleted", { value0: (dept.name) }), "success");
      await fetchDepartments();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to delete department"), "error");
    }
  };

  return {
    departments,
    employees,
    loading,
    saving,
    currentView,
    selectedDepartment,
    openCreate,
    openEdit,
    openView,
    closeForm,
    handleSaveDepartment,
    handleToggleStatus,
    handleDeleteDepartment,
  };
}
