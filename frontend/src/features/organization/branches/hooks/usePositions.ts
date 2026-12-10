import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { Position, PositionFormState } from "../types";

export const DEFAULT_TAX_POSITIONS = [
  "Resident Employee", "Non-Resident Employee", "Senior Executive", "Director", "Managerial", "Specialist", "Staff", "Consultant / Contractor"
];

export function usePositions(_branchId?: string) {
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentView, setCurrentView] = useState<"list" | "create" | "edit" | "view">("list");
  const [selectedPosition, setSelectedPosition] = useState<Position | null>(null);

  const fetchPositions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<Position[]>("/reference/positions");
      setPositions(data);
    } catch (err) {
      console.error("Error fetching positions:", err);
      toast(appUiText("Could not load positions"), appUiText("Please try again."), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPositions(); }, [fetchPositions]);

  const openCreate = () => { setSelectedPosition(null); setCurrentView("create"); };
  const openEdit = (pos: Position) => { setSelectedPosition(pos); setCurrentView("edit"); };
  const openView = (pos: Position) => { setSelectedPosition(pos); setCurrentView("view"); };
  const closeForm = () => { setSelectedPosition(null); setCurrentView("list"); };

  const handleSavePosition = async (form: PositionFormState) => {
    setSaving(true);
    try {
      const payload = { name: form.name.trim(), tax_position: form.tax_position.trim() || null, status: form.status };
      if (selectedPosition && (currentView === "edit" || currentView === "create")) {
        await api.put(`/organization/positions/${selectedPosition.id}`, payload);
        toast(appUiText("Position \"{{value0}}\" updated", { value0: (form.name) }), "success");
      } else {
        await api.post("/organization/positions", { ...payload, sort_order: positions.length });
        toast(appUiText("Position \"{{value0}}\" created", { value0: (form.name) }), "success");
      }
      closeForm();
      await fetchPositions();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to save position"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (pos: Position) => {
    const nextStatus = pos.status === "disabled" ? "active" : "disabled";
    try {
      await api.put(`/organization/positions/${pos.id}`, { status: nextStatus });
      toast(appUiText("Position \"{{value0}}\" is now {{value1}}", { value0: (pos.name), value1: (nextStatus) }), "success");
      await fetchPositions();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to update position"), "error");
    }
  };

  const handleDeletePosition = async (pos: Position) => {
    if (!await confirmAction(appUiText("Delete position \"{{value0}}\"?", { value0: (pos.name) }))) return;
    try {
      await api.delete(`/organization/positions/${pos.id}`);
      toast(appUiText("Position \"{{value0}}\" deleted", { value0: (pos.name) }), "success");
      await fetchPositions();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to delete position"), "error");
    }
  };

  const handleBulkDeletePositions = async (ids: string[]) => {
    if (!ids?.length) return;
    if (!await confirmAction(appUiText("Delete {{value0}} selected position(s)?", { value0: (ids.length) }))) return;
    try {
      await api.post("/organization/positions/bulk-delete", { ids });
      toast(appUiText("Deleted {{value0}} position(s)", { value0: (ids.length) }), "success");
      await fetchPositions();
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to delete positions"), "error");
    }
  };

  const handleImportPositions = async (items: Array<{ name: string; tax_position?: string | null; status?: string; sort_order?: number }>) => {
    if (!items?.length) return false;
    setSaving(true);
    try {
      const payloads = items.map((item, idx) => ({ name: item.name.trim(), tax_position: item.tax_position?.trim() || null, status: item.status === "disabled" ? "disabled" as const : "active" as const, sort_order: item.sort_order ?? positions.length + idx + 1 }));
      await api.post("/organization/positions/bulk", { positions: payloads });
      await fetchPositions();
      toast(appUiText("Successfully imported {{value0}} position(s)", { value0: (payloads.length) }), "success");
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message : appUiText("Failed to import positions"), "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { positions, loading, saving, currentView, selectedPosition, openCreate, openEdit, openView, closeForm, handleSavePosition, handleToggleStatus, handleDeletePosition, handleBulkDeletePositions, handleImportPositions };
}
