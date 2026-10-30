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
      toast("Could not load departments", "Please try again.", "error");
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
        await api.patch(`/organization/departments/${selectedDepartment.id}`, payload);
        toast(`Department "${form.name}" updated`, "success");
      } else {
        await api.post("/organization/departments", payload);
        toast(`Department "${form.name}" created`, "success");
      }

      closeForm();
      await fetchDepartments();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to save department", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (dept: Department) => {
    const nextStatus = dept.status === "disabled" ? "active" : "disabled";
    try {
      await api.patch(`/organization/departments/${dept.id}`, { status: nextStatus });
      toast(`Department "${dept.name}" is now ${nextStatus}`, "success");
      await fetchDepartments();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to update department", "error");
    }
  };

  const handleDeleteDepartment = async (dept: Department) => {
    if (!confirm(`Delete department "${dept.name}"?`)) return;

    try {
      await api.delete(`/organization/departments/${dept.id}`);
      toast(`Department "${dept.name}" deleted`, "success");
      await fetchDepartments();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to delete department", "error");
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
