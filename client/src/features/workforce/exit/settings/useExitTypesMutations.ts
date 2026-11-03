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
          await api.patch(`/hr/exit-types/${id}`, updatePayload);
          toast("Exit Type Updated", "Exit type updated in database", "success");
        } else {
          const insertPayload = {
            name: form.name.trim(),
            code: form.code?.trim() || null,
            remark: form.remark?.trim() || null,
            status: form.status,
            display_order: Number(form.display_order) || exitTypes.length + 1,
          };

          await api.post("/hr/exit-types", insertPayload);
          toast("Exit Type Added", "New exit type saved to database", "success");
        }
        await loadData();
        return true;
      } catch (error: any) {
        toast("Error", error?.message || "Could not save exit type", "error");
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
        await api.patch(`/hr/exit-types/${item.id}`, { status: nextStatus });
        await loadData();
        toast("Status Updated", `Exit type is now ${nextStatus}`, "success");
      } catch (error: any) { toast("Error", error?.message || "Could not update exit type", "error"); }
    },
    [loadData]
  );

  const deleteExitType = useCallback(
    async (id: string) => {
      try {
        await api.delete(`/hr/exit-types/${id}`);
        await loadData();
        toast("Exit Type Deleted", "Exit type deleted from database", "success");
      } catch (error: any) { toast("Error", error?.message || "Could not delete exit type", "error"); }
    },
    [loadData]
  );

  return { saving, saveExitType, toggleExitTypeStatus, deleteExitType };
}
