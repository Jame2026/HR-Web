import { useState, useEffect, useCallback, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { type WarningTypeSetting, type WarningTypeFormData } from "./types";

export function useWarningSettings() {
  const [warningTypes, setWarningTypes] = useState<WarningTypeSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const loadData = useCallback(async () => {
    try {
      const data = await api.get<WarningTypeSetting[]>("/hr/disciplinary/warning-types");
      setWarningTypes(data || []);
    } catch (error) {
      console.error("Failed to load warning types:", error);
      setWarningTypes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    return warningTypes.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchRemark = (item.remark || "").toLowerCase().includes(q);
        if (!matchName && !matchRemark) return false;
      }
      return true;
    });
  }, [warningTypes, statusFilter, searchQuery]);

  const saveWarningType = useCallback(
    async (id: string | undefined, form: WarningTypeFormData): Promise<boolean> => {
      try {
        setSaving(true);
        const payload = {
          name: form.name.trim(),
          alert_days_after: Number(form.alert_days_after) || 0,
          stop_alert_days: Number(form.stop_alert_days) || 0,
          remark: form.remark?.trim() || "",
          status: form.status,
          display_order: Number(form.display_order) || 0,
        };

        if (id) {
          await api.patch(`/hr/disciplinary/warning-types/${id}`, payload);
          toast("Warning Type Updated", "Warning type saved to database", "success");
        } else {
          await api.post("/hr/disciplinary/warning-types", payload);
          toast("Warning Type Added", "New warning type saved to database", "success");
        }

        await loadData();
        return true;
      } catch (err: any) {
        toast("Error", err?.message || "Could not save warning type", "error");
        await loadData();
        return false;
      } finally {
        setSaving(false);
      }
    },
    [loadData]
  );

  const toggleStatus = useCallback(
    async (id: string, current: "active" | "inactive") => {
      const next = current === "active" ? "inactive" : "active";
      try {
        await api.patch(`/hr/disciplinary/warning-types/${id}`, { status: next });
        await loadData();
        toast("Status Updated", `Warning type set to ${next}`, "success");
      } catch (error: any) { toast("Error", error?.message || "Could not update warning type", "error"); }
    },
    [loadData]
  );

  const deleteWarningType = useCallback(
    async (id: string) => {
      try {
        await api.delete(`/hr/disciplinary/warning-types/${id}`);
        await loadData();
        toast("Warning Type Deleted", "Warning type deleted", "success");
      } catch (error: any) { toast("Error", error?.message || "Could not delete warning type", "error"); }
    },
    [loadData]
  );

  return {
    warningTypes: filtered,
    rawWarningTypes: warningTypes,
    loading,
    saving,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    saveWarningType,
    toggleStatus,
    deleteWarningType,
    refreshData: loadData,
  };
}
