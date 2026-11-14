import { uiText as appUiText } from "@/i18n/ui-text";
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
          await api.put(`/hr/disciplinary/warning-types/${id}`, payload);
          toast(appUiText("Warning Type Updated"), appUiText("Warning type saved to database"), "success");
        } else {
          await api.post("/hr/disciplinary/warning-types", payload);
          toast(appUiText("Warning Type Added"), appUiText("New warning type saved to database"), "success");
        }

        await loadData();
        return true;
      } catch (err: any) {
        toast(appUiText("Error"), err?.message || appUiText("Could not save warning type"), "error");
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
        await api.put(`/hr/disciplinary/warning-types/${id}`, { status: next });
        await loadData();
        toast(appUiText("Status Updated"), appUiText("Warning type set to {{value0}}", { value0: (next) }), "success");
      } catch (error: any) { toast(appUiText("Error"), error?.message || appUiText("Could not update warning type"), "error"); }
    },
    [loadData]
  );

  const deleteWarningType = useCallback(
    async (id: string) => {
      try {
        await api.delete(`/hr/disciplinary/warning-types/${id}`);
        await loadData();
        toast(appUiText("Warning Type Deleted"), appUiText("Warning type deleted"), "success");
      } catch (error: any) { toast(appUiText("Error"), error?.message || appUiText("Could not delete warning type"), "error"); }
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
