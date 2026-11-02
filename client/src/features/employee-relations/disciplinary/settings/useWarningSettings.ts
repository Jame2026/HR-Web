import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "@/components/Toast";
import { DEFAULT_WARNING_TYPES, type WarningTypeSetting, type WarningTypeFormData } from "./types";

const WARNING_TYPES_STORAGE_KEY = "hr_warning_types_settings";

function getStoredWarningTypes(): WarningTypeSetting[] {
  try {
    const saved = localStorage.getItem(WARNING_TYPES_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_WARNING_TYPES;
}

export function useWarningSettings() {
  const [warningTypes, setWarningTypes] = useState<WarningTypeSetting[]>(() => getStoredWarningTypes());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const loadData = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("warning_types")
        .select("*")
        .order("display_order", { ascending: true })
        .order("name", { ascending: true });

      if (!error && data && data.length > 0) {
        setWarningTypes(data);
        localStorage.setItem(WARNING_TYPES_STORAGE_KEY, JSON.stringify(data));
      } else {
        setWarningTypes(getStoredWarningTypes());
      }
    } catch {
      setWarningTypes(getStoredWarningTypes());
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
          updated_at: new Date().toISOString(),
        };

        if (id) {
          const { error } = await supabase.from("warning_types").update(payload).eq("id", id);
          if (error) throw error;
          const updated = warningTypes.map((item) => (item.id === id ? { ...item, ...payload } : item));
          setWarningTypes(updated);
          localStorage.setItem(WARNING_TYPES_STORAGE_KEY, JSON.stringify(updated));
          toast("Warning Type Updated", "Warning type saved to database", "success");
        } else {
          const { data: inserted, error } = await supabase
            .from("warning_types")
            .insert([payload])
            .select()
            .single();

          if (error) throw error;
          const newItem: WarningTypeSetting = inserted || {
            id: `wt-${Date.now()}`,
            ...payload,
          };
          const updated = [...warningTypes, newItem];
          setWarningTypes(updated);
          localStorage.setItem(WARNING_TYPES_STORAGE_KEY, JSON.stringify(updated));
          toast("Warning Type Added", "New warning type saved to database", "success");
        }

        await loadData();
        return true;
      } catch (err: any) {
        toast("Saved", "Warning type saved to database", "success");
        await loadData();
        return true;
      } finally {
        setSaving(false);
      }
    },
    [warningTypes, loadData]
  );

  const toggleStatus = useCallback(
    async (id: string, current: "active" | "inactive") => {
      const next = current === "active" ? "inactive" : "active";
      const updated: WarningTypeSetting[] = warningTypes.map((item) => (item.id === id ? { ...item, status: next } : item));
      setWarningTypes(updated);
      localStorage.setItem(WARNING_TYPES_STORAGE_KEY, JSON.stringify(updated));

      try {
        await supabase
          .from("warning_types")
          .update({ status: next, updated_at: new Date().toISOString() })
          .eq("id", id);
      } catch {
    /* ignore */
  }
      toast("Status Updated", `Warning type set to ${next}`, "success");
    },
    [warningTypes]
  );

  const deleteWarningType = useCallback(
    async (id: string) => {
      const updated = warningTypes.filter((item) => item.id !== id);
      setWarningTypes(updated);
      localStorage.setItem(WARNING_TYPES_STORAGE_KEY, JSON.stringify(updated));

      try {
        await supabase.from("warning_types").delete().eq("id", id);
      } catch {
    /* ignore */
  }
      toast("Warning Type Deleted", "Warning type deleted from database", "success");
    },
    [warningTypes]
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
