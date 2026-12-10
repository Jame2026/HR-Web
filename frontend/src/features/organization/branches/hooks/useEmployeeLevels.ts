import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { EmployeeLevel, EmployeeLevelFormState } from "../types";

export function useEmployeeLevels(_branchId?: string) {
  const [employeeLevels, setEmployeeLevels] = useState<EmployeeLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit" | "view">("create");
  const [selectedEmployeeLevel, setSelectedEmployeeLevel] = useState<EmployeeLevel | null>(null);

  const fetchEmployeeLevels = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<EmployeeLevel[]>("/reference/employee-levels");
      setEmployeeLevels(data);
    } catch (err) {
      console.error("Error fetching employee levels:", err);
      toast(appUiText("Could not load employee levels"), appUiText("Please try again."), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchEmployeeLevels(); }, [fetchEmployeeLevels]);

  const openCreate = () => { setSelectedEmployeeLevel(null); setModalMode("create"); setIsModalOpen(true); };
  const openEdit = (item: EmployeeLevel) => { setSelectedEmployeeLevel(item); setModalMode("edit"); setIsModalOpen(true); };
  const openView = (item: EmployeeLevel) => { setSelectedEmployeeLevel(item); setModalMode("view"); setIsModalOpen(true); };
  const closeModal = () => { setSelectedEmployeeLevel(null); setIsModalOpen(false); };

  const handleSaveEmployeeLevel = async (form: EmployeeLevelFormState) => {
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), remark: form.remark.trim() || null, status: form.status };
      if (selectedEmployeeLevel && (modalMode === "edit" || modalMode === "create")) {
        await api.put(`/organization/employee-levels/${selectedEmployeeLevel.id}`, payload);
        toast(appUiText("Employee level \"{{value0}}\" updated", { value0: (form.name) }), "success");
      } else {
        await api.post("/organization/employee-levels", { ...payload, sort_order: employeeLevels.length });
        toast(appUiText("Employee level \"{{value0}}\" created", { value0: (form.name) }), "success");
      }
      closeModal();
      await fetchEmployeeLevels();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to save employee level"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (pos: EmployeeLevel) => {
    const nextStatus = pos.status === "disabled" ? "active" : "disabled";
    try {
      await api.put(`/organization/employee-levels/${pos.id}`, { status: nextStatus });
      toast(appUiText("Employee level \"{{value0}}\" is now {{value1}}", { value0: (pos.name), value1: (nextStatus) }), "success");
      await fetchEmployeeLevels();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to update employee level"), "error");
    }
  };

  const handleDeleteEmployeeLevel = async (pos: EmployeeLevel) => {
    if (!await confirmAction(appUiText("Delete employee level \"{{value0}}\"?", { value0: (pos.name) }))) return;
    try {
      await api.delete(`/organization/employee-levels/${pos.id}`);
      toast(appUiText("Employee level \"{{value0}}\" deleted", { value0: (pos.name) }), "success");
      await fetchEmployeeLevels();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to delete employee level"), "error");
    }
  };

  return { employeeLevels, loading, saving, isModalOpen, modalMode, selectedEmployeeLevel, openCreate, openEdit, openView, closeModal, handleSaveEmployeeLevel, handleToggleStatus, handleDeleteEmployeeLevel };
}
