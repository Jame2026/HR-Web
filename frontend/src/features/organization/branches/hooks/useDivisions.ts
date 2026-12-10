import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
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
export function useDivisions(_branchId?: string) {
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
      const data = await api.get<Division[]>("/reference/divisions", { cache: "no-store" });
      setDivisions(data);
    } catch (err) {
      console.error("Error fetching divisions:", err);
      toast(appUiText("Could not load divisions"), appUiText("Please try again."), "error");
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
        await api.put(`/organization/divisions/${selectedDivision.id}`, payload);
        toast(appUiText("Division \"{{value0}}\" updated", { value0: (form.name) }), "success");
      } else {
        await api.post("/organization/divisions", payload);
        toast(appUiText("Division \"{{value0}}\" created", { value0: (form.name) }), "success");
      }
      closeForm();
      await fetchDivisions();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to save division"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (div: Division) => {
    const nextStatus = div.status === "disabled" ? "active" : "disabled";
    try {
      await api.put(`/organization/divisions/${div.id}`, { status: nextStatus });
      toast(appUiText("Division \"{{value0}}\" is now {{value1}}", { value0: (div.name), value1: (nextStatus) }), "success");
      await fetchDivisions();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to update division"), "error");
    }
  };

  const handleDeleteDivision = async (div: Division) => {
    if (!await confirmAction(appUiText("Delete division \"{{value0}}\"?", { value0: (div.name) }))) return;
    try {
      await api.delete(`/organization/divisions/${div.id}`);
      toast(appUiText("Division \"{{value0}}\" deleted", { value0: (div.name) }), "success");
      await fetchDivisions();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to delete division"), "error");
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

