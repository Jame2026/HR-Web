import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useMemo, useEffect } from "react";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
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

const API_PATH = "/hr/movements/change-status-types";

function cache(items: ChangeStatusTypeItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // storage unavailable; the server copy is the source of truth
  }
}

/** Only the fields the server accepts. */
const toPayload = (items: ChangeStatusTypeItem[]) =>
  items.map(({ id, name, code, remark, change_contract, status, display_order }) => ({
    id, name, code: code ?? null, remark: remark ?? null, change_contract, status, display_order,
  }));

/**
 * The company-wide list from the server; refreshes the local cache that getStoredChangeStatusTypes reads.
 * Returns null when the server has none saved yet (callers keep the cached or default list).
 */
async function fetchServerTypes(): Promise<ChangeStatusTypeItem[] | null> {
  try {
    const items = await api.get<ChangeStatusTypeItem[]>(API_PATH);
    if (!items?.length) return null;
    cache(items);
    return items;
  } catch {
    return null;
  }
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
    fetchServerTypes().then((items) => { if (items) refreshTypes(); });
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

  useEffect(() => {
    fetchServerTypes().then((server) => { if (server) setItems(server); });
  }, []);

  /** Saves the whole list company-wide; on failure the screen goes back to the saved list. */
  const persist = useCallback(async (next: ChangeStatusTypeItem[]): Promise<boolean> => {
    const previous = items;
    setItems(next);
    try {
      const saved = await api.put<ChangeStatusTypeItem[]>(API_PATH, { items: toPayload(next) });
      const final = saved?.length ? saved : next;
      setItems(final);
      cache(final);
      return true;
    } catch (err: unknown) {
      setItems(previous);
      toast(appUiText("Error"), err instanceof Error ? err.message : appUiText("Failed to save change status types"), "error");
      return false;
    }
  }, [items]);

  const saveItem = useCallback(
    async (item: Partial<ChangeStatusTypeItem> & { name: string }): Promise<boolean> => {
      try {
        setSaving(true);
        if (item.id) {
          const next = items.map((i) =>
            i.id === item.id ? { ...i, ...item } : i
          );
          if (!(await persist(next))) return false;
          toast(appUiText("Success"), appUiText("Change status type updated"), "success");
        } else {
          const newItem: ChangeStatusTypeItem = {
            id: `cst-${Date.now()}`,
            name: item.name.trim(),
            change_contract: Boolean(item.change_contract),
            status: item.status || "active",
            display_order: items.length + 1,
          };
          if (!(await persist([...items, newItem]))) return false;
          toast(appUiText("Success"), appUiText("Change status type added"), "success");
        }
        return true;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to save";
        toast(appUiText("Error"), msg, "error");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [items, persist]
  );

  const toggleContract = useCallback(
    async (id: string) => {
      const next = items.map((i) =>
        i.id === id ? { ...i, change_contract: !i.change_contract } : i
      );
      if (await persist(next)) toast(appUiText("Updated"), appUiText("Contract flag toggled"), "success");
    },
    [items, persist]
  );

  const deleteItem = useCallback(
    async (id: string, name: string) => {
      if (!await confirmAction(appUiText("Delete \"{{value0}}\"?", { value0: (name) }))) return;
      const next = items.filter((i) => i.id !== id);
      if (await persist(next)) toast(appUiText("Deleted"), appUiText("Change status type removed"), "success");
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
