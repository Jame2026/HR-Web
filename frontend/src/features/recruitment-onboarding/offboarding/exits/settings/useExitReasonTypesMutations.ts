import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { ExitReasonTypeSetting, SettingFormData } from "./types";

export function useExitReasonTypesMutations(
  reasonTypes: ExitReasonTypeSetting[],
  loadData: () => Promise<void>
) {
  const [saving, setSaving] = useState(false);

  const saveReasonType = useCallback(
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
          await api.put(`/hr/exit-reason-types/${id}`, updatePayload);
          toast(appUiText("Reason Type Updated"), appUiText("Reason type updated in database"), "success");
        } else {
          const insertPayload = {
            name: form.name.trim(),
            code: form.code?.trim() || null,
            remark: form.remark?.trim() || null,
            status: form.status,
            display_order: Number(form.display_order) || reasonTypes.length + 1,
          };

          await api.post("/hr/exit-reason-types", insertPayload);
          toast(appUiText("Reason Type Added"), appUiText("New reason type saved to database"), "success");
        }
        await loadData();
        return true;
      } catch (error: any) {
        toast(appUiText("Error"), error?.message || appUiText("Could not save reason type"), "error");
        await loadData();
        return false;
      } finally {
        setSaving(false);
      }
    },
    [reasonTypes, loadData]
  );

  const toggleReasonTypeStatus = useCallback(
    async (item: ExitReasonTypeSetting) => {
      const nextStatus = item.status === "active" ? "inactive" : "active";
      try {
        await api.put(`/hr/exit-reason-types/${item.id}`, { status: nextStatus });
        await loadData();
        toast(appUiText("Status Updated"), appUiText("Reason type is now {{value0}}", { value0: (nextStatus) }), "success");
      } catch (error: any) { toast(appUiText("Error"), error?.message || appUiText("Could not update reason type"), "error"); }
    },
    [loadData]
  );

  const deleteReasonType = useCallback(
    async (id: string) => {
      try {
        await api.delete(`/hr/exit-reason-types/${id}`);
        await loadData();
        toast(appUiText("Reason Type Deleted"), appUiText("Reason type deleted from database"), "success");
      } catch (error: any) { toast(appUiText("Error"), error?.message || appUiText("Could not delete reason type"), "error"); }
    },
    [loadData]
  );

  return { saving, saveReasonType, toggleReasonTypeStatus, deleteReasonType };
}
