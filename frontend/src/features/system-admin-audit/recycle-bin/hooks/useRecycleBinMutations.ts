import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { MODULES } from "../constants";
import type { BinItem } from "../types";
import { restoreSingleItem, deleteForeverSingleItem } from "./recycleBinActionHandlers";

interface UseRecycleBinMutationsProps {
  isAdmin: boolean;
  loadItems: () => Promise<void>;
}

export function useRecycleBinMutations({
  isAdmin,
  loadItems,
}: UseRecycleBinMutationsProps) {
  const [confirming, setConfirming] = useState<BinItem | BinItem[] | null>(null);
  const [working, setWorking] = useState(false);

  const restore = useCallback(
    async (item: BinItem) => {
      setWorking(true);
      const error = await restoreSingleItem(item);
      setWorking(false);
      if (error) {
        toast(appUiText("Error"), appUiText("Failed to restore item"), "error");
        return;
      }
      toast(
        appUiText("Restored"),
        appUiText("\"{{value0}}\" is back in {{value1}}.", { value0: (item.label), value1: (MODULES.find((m) => m.table === item.table)?.name) }),
        "success"
      );
      logActivity({
        module: "settings",
        action: "updated",
        entityType: item.table,
        entityId: String(item.id),
        actorName: "Admin",
        actorRole: "Admin",
        description: `Restored record "${item.label}" from Recycle Bin (${item.table})`,
        branchId: item.raw?.branch_id || undefined,
      });
      setConfirming(null);
      loadItems();
    },
    [loadItems]
  );

  const bulkRestore = useCallback(
    async (items: BinItem[]) => {
      if (items.length === 0) return;
      setWorking(true);
      const results = await Promise.all(items.map((i) => restoreSingleItem(i)));
      setWorking(false);
      const failed = results.filter(Boolean).length;
      if (failed > 0) {
        toast(appUiText("Partial Success"), appUiText("Restored {{value0}} of {{value1}} items.", { value0: (items.length - failed), value1: (items.length) }), "warning");
      } else {
        toast(appUiText("Success"), appUiText("Restored {{value0}} item(s) successfully.", { value0: (items.length) }), "success");
      }
      logActivity({
        module: "settings",
        action: "updated",
        entityType: "multiple",
        actorName: "Admin",
        actorRole: "Admin",
        description: `Bulk restored ${items.length} records from Recycle Bin`,
      });
      setConfirming(null);
      loadItems();
    },
    [loadItems]
  );

  const deleteForever = useCallback(
    async (target: BinItem | BinItem[]) => {
      if (!isAdmin) {
        toast(appUiText("Access denied"), appUiText("Only administrators can permanently delete Recycle Bin items."), "error");
        return;
      }
      setWorking(true);

      const items = Array.isArray(target) ? target : [target];
      const results = await Promise.all(items.map((i) => deleteForeverSingleItem(i)));
      setWorking(false);

      const failed = results.filter(Boolean).length;
      if (failed > 0) {
        toast(appUiText("Partial Success"), appUiText("Deleted {{value0}} of {{value1}} items.", { value0: (items.length - failed), value1: (items.length) }), "warning");
      } else {
        toast(appUiText("Deleted forever"), appUiText("{{value0}} item(s) permanently erased.", { value0: (items.length) }), "success");
      }

      items.forEach((item) => {
        logActivity({
          module: "settings",
          action: "deleted",
          entityType: item.table,
          entityId: String(item.id),
          actorName: "Admin",
          actorRole: "Admin",
          description: `Permanently deleted record "${item.label}" (${item.table})`,
          branchId: item.raw?.branch_id || undefined,
        });
      });

      setConfirming(null);
      loadItems();
    },
    [isAdmin, loadItems]
  );

  return {
    confirming,
    setConfirming,
    working,
    restore,
    bulkRestore,
    deleteForever,
  };
}
