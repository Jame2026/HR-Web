import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { ContractType, ContractTypeFormState } from "../types";

export function useContractTypes(branchId?: string) {
  const [contractTypes, setContractTypes] = useState<ContractType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentView, setCurrentView] = useState<"list" | "create" | "edit" | "view">("list");
  const [selectedContractType, setSelectedContractType] = useState<ContractType | null>(null);

  const fetchContractTypes = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<ContractType[]>("/reference/contract-types");
      setContractTypes(data);
    } catch (err) {
      console.error("Error fetching contract types:", err);
      toast("Could not load contract types", "Please try again.", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchContractTypes(); }, [fetchContractTypes]);

  const openCreate = () => { setSelectedContractType(null); setCurrentView("create"); };
  const openEdit = (pos: ContractType) => { setSelectedContractType(pos); setCurrentView("edit"); };
  const openView = (pos: ContractType) => { setSelectedContractType(pos); setCurrentView("view"); };
  const closeForm = () => { setSelectedContractType(null); setCurrentView("list"); };

  const handleSaveContractType = async (form: ContractTypeFormState) => {
    setSaving(true);
    try {
      const periodMonths = form.period_months.trim() ? Number(form.period_months) : null;
      const alertDays = form.alert_days_before.trim() ? Number(form.alert_days_before) : 30;
      if ((periodMonths !== null && (!Number.isInteger(periodMonths) || periodMonths < 0 || periodMonths > 2147483647)) || !Number.isInteger(alertDays) || alertDays < 0 || alertDays > 2147483647) {
        throw new Error("Period and alert days must be non-negative whole numbers");
      }
      const payload = { name: form.name.trim(), term: form.term, period_months: periodMonths, alert_days_before: alertDays, status: form.status };
      if (selectedContractType && (currentView === "edit" || currentView === "create")) {
        await api.patch(`/organization/contract-types/${selectedContractType.id}`, payload);
        toast(`Contract type "${form.name}" updated`, "success");
      } else {
        await api.post("/organization/contract-types", { ...payload, sort_order: contractTypes.length });
        toast(`Contract type "${form.name}" created`, "success");
      }
      closeForm();
      await fetchContractTypes();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to save contract type", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (pos: ContractType) => {
    const nextStatus = pos.status === "disabled" ? "active" : "disabled";
    try {
      await api.patch(`/organization/contract-types/${pos.id}`, { status: nextStatus });
      toast(`Contract type "${pos.name}" is now ${nextStatus}`, "success");
      await fetchContractTypes();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to update contract type", "error");
    }
  };

  const handleDeleteContractType = async (pos: ContractType) => {
    if (!confirm(`Delete contract type "${pos.name}"?`)) return;
    try {
      await api.delete(`/organization/contract-types/${pos.id}`);
      toast(`Contract type "${pos.name}" deleted`, "success");
      await fetchContractTypes();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to delete contract type", "error");
    }
  };

  return { contractTypes, loading, saving, currentView, selectedContractType, openCreate, openEdit, openView, closeForm, handleSaveContractType, handleToggleStatus, handleDeleteContractType };
}
