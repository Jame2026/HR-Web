import { useState, useCallback, useMemo, useEffect } from "react";
import { toast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import { DEFAULT_CHANGE_STATUS_TYPES, type ChangeStatusTypeItem } from "./types";

const STORAGE_KEY = "hr_change_status_types_settings";

export function getStoredChangeStatusTypes(): ChangeStatusTypeItem[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback
  }
  return DEFAULT_CHANGE_STATUS_TYPES;
}

export function useActiveChangeStatusTypeNames() {
  const [typeNames, setTypeNames] = useState<string[]>(() => {
    return getStoredChangeStatusTypes()
      .filter((i) => i.status === "active")
      .map((i) => i.name);
  });

  const refreshTypes = useCallback(() => {
    const active = getStoredChangeStatusTypes()
      .filter((i) => i.status === "active")
      .map((i) => i.name);
    setTypeNames(active.length > 0 ? active : DEFAULT_CHANGE_STATUS_TYPES.map((i) => i.name));
  }, []);

  useEffect(() => {
    refreshTypes();
  }, [refreshTypes]);

  return { typeNames, refreshTypes };
}

export function useChangeStatusTypes() {
  const [items, setItems] = useState<ChangeStatusTypeItem[]>(() => {
    return getStoredChangeStatusTypes();
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [saving, setSaving] = useState(false);

  const persist = useCallback((next: ChangeStatusTypeItem[]) => {
    setItems(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      supabase
        .from("employee_settings")
        .upsert({ id: "default", change_status_types: next }, { onConflict: "id" })
        .then(() => {});
    } catch {
      // localStorage is authoritative fallback
    }
  }, []);

  const saveItem = useCallback(
    async (item: Partial<ChangeStatusTypeItem> & { name: string }): Promise<boolean> => {
      try {
        setSaving(true);
        if (item.id) {
          const next = items.map((i) =>
            i.id === item.id ? { ...i, ...item } : i
          );
          persist(next);
          toast("Success", "Change status type updated", "success");
        } else {
          const newItem: ChangeStatusTypeItem = {
            id: `cst-${Date.now()}`,
            name: item.name.trim(),
            change_contract: Boolean(item.change_contract),
            status: item.status || "active",
            display_order: items.length + 1,
          };
          persist([...items, newItem]);
          toast("Success", "Change status type added", "success");
        }
        return true;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to save";
        toast("Error", msg, "error");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [items, persist]
  );

  const toggleContract = useCallback(
    (id: string) => {
      const next = items.map((i) =>
        i.id === id ? { ...i, change_contract: !i.change_contract } : i
      );
      persist(next);
      toast("Updated", "Contract flag toggled", "success");
    },
    [items, persist]
  );

  const deleteItem = useCallback(
    (id: string, name: string) => {
      if (!window.confirm(`Delete "${name}"?`)) return;
      const next = items.filter((i) => i.id !== id);
      persist(next);
      toast("Deleted", "Change status type removed", "success");
    },
    [items, persist]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchSearch =
        !search.trim() ||
        item.name.toLowerCase().includes(search.toLowerCase());
      const matchStatus =
        statusFilter === "all" || item.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [items, search, statusFilter]);

  return {
    items: filteredItems,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    saving,
    saveItem,
    toggleContract,
    deleteItem,
  };
}
