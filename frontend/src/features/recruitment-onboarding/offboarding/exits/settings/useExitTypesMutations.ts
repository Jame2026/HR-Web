import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { ExitTypeSetting, SettingFormData } from "./types";

export function useExitTypesMutations(
  exitTypes: ExitTypeSetting[],
  loadData: () => Promise<void>
) {
  const [saving, setSaving] = useState(false);

  const saveExitType = useCallback(
    async (id: string | null, form: SettingFormData) => {
      setSaving(true);
      try {
        if (id) {
          const updatePayload = {
            name: form.name.trim(),
            code: form.code?.trim() || null,
            remark: form.remark?.trim() || null,
            status: form.status,
            display_order: Number(form.display_order) || 0,
          };
          await api.put(`/hr/exit-types/${id}`, updatePayload);
          toast(appUiText("Exit Type Updated"), appUiText("Exit type updated in database"), "success");
        } else {
          const insertPayload = {
            name: form.name.trim(),
            code: form.code?.trim() || null,
            remark: form.remark?.trim() || null,
            status: form.status,
            display_order: Number(form.display_order) || exitTypes.length + 1,
          };

          await api.post("/hr/exit-types", insertPayload);
          toast(appUiText("Exit Type Added"), appUiText("New exit type saved to database"), "success");
        }
        await loadData();
        return true;
      } catch (error: any) {
        toast(appUiText("Error"), error?.message || appUiText("Could not save exit type"), "error");
        await loadData();
        return false;
      } finally {
        setSaving(false);
      }
    },
    [exitTypes, loadData]
  );

  const toggleExitTypeStatus = useCallback(
    async (item: ExitTypeSetting) => {
      const nextStatus = item.status === "active" ? "inactive" : "active";
      try {
        await api.put(`/hr/exit-types/${item.id}`, { status: nextStatus });
        await loadData();
        toast(appUiText("Status Updated"), appUiText("Exit type is now {{value0}}", { value0: (nextStatus) }), "success");
      } catch (error: any) { toast(appUiText("Error"), error?.message || appUiText("Could not update exit type"), "error"); }
    },
    [loadData]
  );

  const deleteExitType = useCallback(
    async (id: string) => {
      try {
        await api.delete(`/hr/exit-types/${id}`);
        await loadData();
        toast(appUiText("Exit Type Deleted"), appUiText("Exit type deleted from database"), "success");
      } catch (error: any) { toast(appUiText("Error"), error?.message || appUiText("Could not delete exit type"), "error"); }
    },
    [loadData]
  );

  return { saving, saveExitType, toggleExitTypeStatus, deleteExitType };
}
