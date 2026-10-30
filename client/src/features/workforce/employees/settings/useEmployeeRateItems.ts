import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { EmployeeRateItemSetting } from "./types";

export function useEmployeeRateItems() {
  const [rateItems, setRateItems] = useState<EmployeeRateItemSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadRateItems = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.get<EmployeeRateItemSetting[]>("/employees/rate-items");
      setRateItems(data);
    } catch (err: any) {
      console.error("Failed to load rate items:", err);
      toast("Error", "Could not load rate items", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRateItems();
  }, [loadRateItems]);

  const saveRateItem = useCallback(
    async (item: Partial<EmployeeRateItemSetting> & { name: string }): Promise<boolean> => {
      try {
        setSaving(true);
        const payload = {
          name: item.name.trim(),
          default_amount: Number(item.default_amount) || 0,
          remark: item.remark?.trim() || "",
          status: item.status || "active",
          display_order: Number(item.display_order) || 0,
        };

        if (item.id) {
          await api.patch(`/employees/rate-items/${item.id}`, payload);
        } else {
          await api.post("/employees/rate-items", payload);
        }
        toast("Success", item.id ? "Rate item updated" : "Rate item created", "success");
        await loadRateItems();
        return true;
      } catch (err: any) {
        console.error("Failed to save rate item:", err);
        toast("Error", err.message || "Failed to save rate item", "error");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [loadRateItems]
  );

  const toggleStatus = useCallback(
    async (id: string, currentStatus: "active" | "inactive") => {
      try {
        const nextStatus = currentStatus === "active" ? "inactive" : "active";
        await api.patch(`/employees/rate-items/${id}`, { status: nextStatus });
        setRateItems((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r))
        );
        toast("Updated", `Rate item set to ${nextStatus}`, "success");
      } catch (err: any) {
        toast("Error", err.message || "Failed to update status", "error");
      }
    },
    []
  );

  const deleteRateItem = useCallback(
    async (id: string) => {
      try {
        await api.delete(`/employees/rate-items/${id}`);
        setRateItems((prev) => prev.filter((r) => r.id !== id));
        toast("Deleted", "Rate item removed", "success");
      } catch (err: any) {
        toast("Error", err.message || "Failed to delete rate item", "error");
      }
    },
    []
  );

  return {
    rateItems,
    loading,
    saving,
    saveRateItem,
    toggleStatus,
    deleteRateItem,
    refreshRateItems: loadRateItems,
  };
}
