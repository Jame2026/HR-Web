import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { EmployeeFieldSetting } from "./types";

export function useEmployeeFields() {
  const [fields, setFields] = useState<EmployeeFieldSetting[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFields = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.get<EmployeeFieldSetting[]>("/employees/field-settings");
      setFields(data);
    } catch (err: any) {
      console.error("Failed to load employee fields:", err);
      toast(appUiText("Error"), appUiText("Could not load employee fields"), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFields();
  }, [loadFields]);

  const toggleRequired = useCallback(async (id: string, current: boolean) => {
    try {
      const next = !current;
      await api.put(`/employees/field-settings/${id}`, { is_required: next });
      setFields((prev) =>
        prev.map((f) => (f.id === id ? { ...f, is_required: next } : f))
      );
      toast(appUiText("Updated"), appUiText("Field requirement updated"), "success");
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Failed to update field"), "error");
    }
  }, []);

  const toggleEnabled = useCallback(async (id: string, current: boolean) => {
    try {
      const next = !current;
      await api.put(`/employees/field-settings/${id}`, { is_enabled: next });
      setFields((prev) =>
        prev.map((f) => (f.id === id ? { ...f, is_enabled: next } : f))
      );
      toast(appUiText("Updated"), appUiText("Field visibility updated"), "success");
    } catch (err: any) {
      toast(appUiText("Error"), err.message || appUiText("Failed to update field"), "error");
    }
  }, []);

  return {
    fields,
    loading,
    toggleRequired,
    toggleEnabled,
    refreshFields: loadFields,
  };
}
