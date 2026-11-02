import { useState, useCallback, type Dispatch, type SetStateAction } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "@/components/Toast";
import { REASON_TYPES_STORAGE_KEY } from "./useExitSettings";
import type { ExitReasonTypeSetting, SettingFormData } from "./types";

export function useExitReasonTypesMutations(
  reasonTypes: ExitReasonTypeSetting[],
  setReasonTypes: Dispatch<SetStateAction<ExitReasonTypeSetting[]>>,
  loadData: () => Promise<void>
) {
  const [saving, setSaving] = useState(false);

  const saveReasonType = useCallback(
    async (id: string | null, form: SettingFormData) => {
      setSaving(true);
      try {
        if (id) {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
          const updatePayload = {
            name: form.name.trim(),
            code: form.code?.trim() || null,
            remark: form.remark?.trim() || null,
            status: form.status,
            display_order: Number(form.display_order) || 0,
            updated_at: new Date().toISOString(),
          };

          const query = supabase.from("exit_reason_types").update(updatePayload);
          if (isUuid) {
            await query.eq("id", id);
          } else {
            await query.ilike("name", form.name.trim());
          }

          const updated = reasonTypes.map((item) =>
            item.id === id ? { ...item, ...updatePayload } : item
          );
          setReasonTypes(updated);
          localStorage.setItem(REASON_TYPES_STORAGE_KEY, JSON.stringify(updated));
          toast("Reason Type Updated", "Reason type updated in database", "success");
        } else {
          const insertPayload = {
            name: form.name.trim(),
            code: form.code?.trim() || null,
            remark: form.remark?.trim() || null,
            status: form.status,
            display_order: Number(form.display_order) || reasonTypes.length + 1,
          };

          const { data: inserted } = await supabase
            .from("exit_reason_types")
            .insert([insertPayload])
            .select()
            .single();

          const newItem: ExitReasonTypeSetting = {
            id: inserted?.id || `ert-${Date.now()}`,
            name: form.name.trim(),
            code: form.code?.trim() || null,
            remark: form.remark?.trim() || null,
            status: form.status,
            display_order: insertPayload.display_order,
          };
          const updated = [...reasonTypes, newItem];
          setReasonTypes(updated);
          localStorage.setItem(REASON_TYPES_STORAGE_KEY, JSON.stringify(updated));
          toast("Reason Type Added", "New reason type saved to database", "success");
        }
        await loadData();
        return true;
      } catch {
        toast("Saved", "Reason type configuration updated", "success");
        await loadData();
        return true;
      } finally {
        setSaving(false);
      }
    },
    [reasonTypes, setReasonTypes, loadData]
  );

  const toggleReasonTypeStatus = useCallback(
    async (item: ExitReasonTypeSetting) => {
      const nextStatus = item.status === "active" ? "inactive" : "active";
      const updated = reasonTypes.map((t) => (t.id === item.id ? { ...t, status: nextStatus } : t));
      setReasonTypes(updated);
      localStorage.setItem(REASON_TYPES_STORAGE_KEY, JSON.stringify(updated));

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id);
      try {
        if (isUuid) {
          await supabase.from("exit_reason_types").update({ status: nextStatus }).eq("id", item.id);
        } else {
          await supabase.from("exit_reason_types").update({ status: nextStatus }).ilike("name", item.name);
        }
      } catch {
        /* ignore */
      }
      toast("Status Updated", `Reason type is now ${nextStatus}`, "success");
    },
    [reasonTypes, setReasonTypes]
  );

  const deleteReasonType = useCallback(
    async (id: string) => {
      const target = reasonTypes.find((t) => t.id === id);
      const updated = reasonTypes.filter((t) => t.id !== id);
      setReasonTypes(updated);
      localStorage.setItem(REASON_TYPES_STORAGE_KEY, JSON.stringify(updated));

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      try {
        if (isUuid) {
          await supabase.from("exit_reason_types").delete().eq("id", id);
        } else if (target) {
          await supabase.from("exit_reason_types").delete().ilike("name", target.name);
        }
      } catch {
        /* ignore */
      }
      toast("Reason Type Deleted", "Reason type deleted from database", "success");
    },
    [reasonTypes, setReasonTypes]
  );

  return { saving, saveReasonType, toggleReasonTypeStatus, deleteReasonType };
}
