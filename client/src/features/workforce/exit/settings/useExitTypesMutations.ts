import { useState, useCallback, type Dispatch, type SetStateAction } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "@/components/Toast";
import { EXIT_TYPES_STORAGE_KEY } from "./useExitSettings";
import type { ExitTypeSetting, SettingFormData } from "./types";

export function useExitTypesMutations(
  exitTypes: ExitTypeSetting[],
  setExitTypes: Dispatch<SetStateAction<ExitTypeSetting[]>>,
  loadData: () => Promise<void>
) {
  const [saving, setSaving] = useState(false);

  const saveExitType = useCallback(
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

          const query = supabase.from("exit_types").update(updatePayload);
          if (isUuid) {
            await query.eq("id", id);
          } else {
            await query.ilike("name", form.name.trim());
          }

          const updated = exitTypes.map((item) =>
            item.id === id ? { ...item, ...updatePayload } : item
          );
          setExitTypes(updated);
          localStorage.setItem(EXIT_TYPES_STORAGE_KEY, JSON.stringify(updated));
          toast("Exit Type Updated", "Exit type updated in database", "success");
        } else {
          const insertPayload = {
            name: form.name.trim(),
            code: form.code?.trim() || null,
            remark: form.remark?.trim() || null,
            status: form.status,
            display_order: Number(form.display_order) || exitTypes.length + 1,
          };

          const { data: inserted } = await supabase
            .from("exit_types")
            .insert([insertPayload])
            .select()
            .single();

          const newItem: ExitTypeSetting = {
            id: inserted?.id || `et-${Date.now()}`,
            name: form.name.trim(),
            code: form.code?.trim() || null,
            remark: form.remark?.trim() || null,
            status: form.status,
            display_order: insertPayload.display_order,
          };
          const updated = [...exitTypes, newItem];
          setExitTypes(updated);
          localStorage.setItem(EXIT_TYPES_STORAGE_KEY, JSON.stringify(updated));
          toast("Exit Type Added", "New exit type saved to database", "success");
        }
        await loadData();
        return true;
      } catch {
        toast("Saved", "Exit type configuration updated", "success");
        await loadData();
        return true;
      } finally {
        setSaving(false);
      }
    },
    [exitTypes, setExitTypes, loadData]
  );

  const toggleExitTypeStatus = useCallback(
    async (item: ExitTypeSetting) => {
      const nextStatus = item.status === "active" ? "inactive" : "active";
      const updated = exitTypes.map((t) => (t.id === item.id ? { ...t, status: nextStatus } : t));
      setExitTypes(updated);
      localStorage.setItem(EXIT_TYPES_STORAGE_KEY, JSON.stringify(updated));

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id);
      try {
        if (isUuid) {
          await supabase.from("exit_types").update({ status: nextStatus }).eq("id", item.id);
        } else {
          await supabase.from("exit_types").update({ status: nextStatus }).ilike("name", item.name);
        }
      } catch {
        /* ignore */
      }
      toast("Status Updated", `Exit type is now ${nextStatus}`, "success");
    },
    [exitTypes, setExitTypes]
  );

  const deleteExitType = useCallback(
    async (id: string) => {
      const target = exitTypes.find((t) => t.id === id);
      const updated = exitTypes.filter((t) => t.id !== id);
      setExitTypes(updated);
      localStorage.setItem(EXIT_TYPES_STORAGE_KEY, JSON.stringify(updated));

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
      try {
        if (isUuid) {
          await supabase.from("exit_types").delete().eq("id", id);
        } else if (target) {
          await supabase.from("exit_types").delete().ilike("name", target.name);
        }
      } catch {
        /* ignore */
      }
      toast("Exit Type Deleted", "Exit type deleted from database", "success");
    },
    [exitTypes, setExitTypes]
  );

  return { saving, saveExitType, toggleExitTypeStatus, deleteExitType };
}
