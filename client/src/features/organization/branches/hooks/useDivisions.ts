import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Division, DivisionFormState } from "../types";

export interface HeadOfDivisionOption {
  id: string;
  name: string;
  role?: string;
  avatar_url?: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function useDivisions(branchId?: string) {
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState<HeadOfDivisionOption[]>([]);
  const [currentView, setCurrentView] = useState<"list" | "create" | "edit" | "view">("list");
  const [selectedDivision, setSelectedDivision] = useState<Division | null>(null);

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
      console.error("Error fetching employees for division head:", err);
    }
  }, []);

  const fetchDivisions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<Division[]>("/reference/divisions");
      setDivisions(data);
    } catch (err) {
      console.error("Error fetching divisions:", err);
      toast("Could not load divisions", "Please try again.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDivisions();
    fetchEmployees();
  }, [fetchDivisions, fetchEmployees]);

  const openCreate = () => { setSelectedDivision(null); setCurrentView("create"); };
  const openEdit = (div: Division) => { setSelectedDivision(div); setCurrentView("edit"); };
  const openView = (div: Division) => { setSelectedDivision(div); setCurrentView("view"); };
  const closeForm = () => { setSelectedDivision(null); setCurrentView("list"); };

  const handleSaveDivision = async (form: DivisionFormState) => {
    setSaving(true);
    try {
      const validHeadId = form.head_of_division_id && UUID_REGEX.test(form.head_of_division_id.trim())
        ? form.head_of_division_id.trim()
        : null;

      const payload = {
        name: form.name.trim(),
        code: form.code?.trim() || null,
        head_of_division_id: validHeadId,
        head_of_division_name: form.head_of_division_name?.trim() || null,
        status: form.status,
      };

      if (selectedDivision && (currentView === "edit" || currentView === "create")) {
        await api.patch(`/organization/divisions/${selectedDivision.id}`, payload);
        toast(`Division "${form.name}" updated`, "success");
      } else {
        await api.post("/organization/divisions", payload);
        toast(`Division "${form.name}" created`, "success");
      }
      closeForm();
      await fetchDivisions();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to save division", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (div: Division) => {
    const nextStatus = div.status === "disabled" ? "active" : "disabled";
    try {
      await api.patch(`/organization/divisions/${div.id}`, { status: nextStatus });
      toast(`Division "${div.name}" is now ${nextStatus}`, "success");
      await fetchDivisions();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to update division", "error");
    }
  };

  const handleDeleteDivision = async (div: Division) => {
    if (!confirm(`Delete division "${div.name}"?`)) return;
    try {
      await api.delete(`/organization/divisions/${div.id}`);
      toast(`Division "${div.name}" deleted`, "success");
      await fetchDivisions();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to delete division", "error");
    }
  };

  return {
    divisions,
    employees,
    loading,
    saving,
    currentView,
    selectedDivision,
    openCreate,
    openEdit,
    openView,
    closeForm,
    handleSaveDivision,
    handleToggleStatus,
    handleDeleteDivision,
  };
}

