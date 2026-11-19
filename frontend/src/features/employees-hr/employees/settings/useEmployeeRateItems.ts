import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { EmployeeRateItemSetting } from "./types";

export function useEmployeeRateItems(enabled = true, { silent = false }: { silent?: boolean } = {}) {
  const [rateItems, setRateItems] = useState<EmployeeRateItemSetting[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [saving, setSaving] = useState(false);

  const loadRateItems = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.get<EmployeeRateItemSetting[]>("/employees/rate-items");
      setRateItems(data);
    } catch (err: any) {
      console.error("Failed to load rate items:", err);
      // Read-only surfaces fall back to saved values instead of interrupting with a toast.
      if (!silent) toast(appUiText("Error"), appUiText("Could not load rate items"), "error");
    } finally {
      setLoading(false);
    }
  }, [silent]);

  useEffect(() => {
    if (enabled) {
      loadRateItems();
    } else {
      setLoading(false);
    }
  }, [enabled, loadRateItems]);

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
          await api.put(`/employees/rate-items/${item.id}`, payload);
        } else {
          await api.post("/employees/rate-items", payload);
        }
        toast(appUiText("Success"), item.id ? appUiText("Rate item updated") : appUiText("Rate item created"), "success");
        await loadRateItems();
        return true;
      } catch (err: any) {
        console.error("Failed to save rate item:", err);
        toast(appUiText("Error"), err.message || appUiText("Failed to save rate item"), "error");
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
        await api.put(`/employees/rate-items/${id}`, { status: nextStatus });
        setRateItems((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r))
        );
        toast(appUiText("Updated"), appUiText("Rate item set to {{value0}}", { value0: (nextStatus) }), "success");
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to update status"), "error");
      }
    },
    []
  );

  const deleteRateItem = useCallback(
    async (id: string) => {
      try {
        await api.delete(`/employees/rate-items/${id}`);
        setRateItems((prev) => prev.filter((r) => r.id !== id));
        toast(appUiText("Deleted"), appUiText("Rate item removed"), "success");
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to delete rate item"), "error");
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
