import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { EmployeeLevel, EmployeeLevelFormState } from "../types";

export function useEmployeeLevels(branchId?: string) {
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
      toast("Could not load employee levels", "Please try again.", "error");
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
        await api.patch(`/organization/employee-levels/${selectedEmployeeLevel.id}`, payload);
        toast(`Employee level "${form.name}" updated`, "success");
      } else {
        await api.post("/organization/employee-levels", { ...payload, sort_order: employeeLevels.length });
        toast(`Employee level "${form.name}" created`, "success");
      }
      closeModal();
      await fetchEmployeeLevels();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to save employee level", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (pos: EmployeeLevel) => {
    const nextStatus = pos.status === "disabled" ? "active" : "disabled";
    try {
      await api.patch(`/organization/employee-levels/${pos.id}`, { status: nextStatus });
      toast(`Employee level "${pos.name}" is now ${nextStatus}`, "success");
      await fetchEmployeeLevels();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to update employee level", "error");
    }
  };

  const handleDeleteEmployeeLevel = async (pos: EmployeeLevel) => {
    if (!confirm(`Delete employee level "${pos.name}"?`)) return;
    try {
      await api.delete(`/organization/employee-levels/${pos.id}`);
      toast(`Employee level "${pos.name}" deleted`, "success");
      await fetchEmployeeLevels();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to delete employee level", "error");
    }
  };

  return { employeeLevels, loading, saving, isModalOpen, modalMode, selectedEmployeeLevel, openCreate, openEdit, openView, closeModal, handleSaveEmployeeLevel, handleToggleStatus, handleDeleteEmployeeLevel };
}
