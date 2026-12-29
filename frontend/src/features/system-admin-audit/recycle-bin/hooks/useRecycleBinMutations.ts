import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { uiText } from "@/i18n/ui-text";
import { toast } from "@/components/Toast";
import type { BinItem } from "../types";
import { restoreSingleItem, deleteForeverSingleItem } from "./recycleBinActionHandlers";
import { notifyOrphanedWrite } from "./recycleBinReads";
import { recordKey } from "../timeline";

// Reserve headroom for list and detail reads under the shared 40 requests/minute limit.
const BATCH_SIZE = 6;
const BATCH_INTERVAL_MS = 11_000;

interface UseRecycleBinMutationsProps {
  isAdmin: boolean;
  removeItems: (items: BinItem[]) => void;
}

type Target = BinItem | BinItem[];

function successMessage(deleting: boolean, count: number) {
  if (deleting) {
    return count === 1 ? uiText("1 record deleted forever.") : uiText("{{count}} records deleted forever.", { count });
  }
  return count === 1 ? uiText("1 record restored.") : uiText("{{count}} records restored.", { count });
}

export function useRecycleBinMutations({ isAdmin, removeItems }: UseRecycleBinMutationsProps) {
  const [confirming, setConfirming] = useState<Target | null>(null);
  const [pending, setPending] = useState<{ deletingKey: string | null } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const busy = useRef(false);
  const scope = useRef(0);

  // removeItems is scoped to branch access. Keep pending UI and busy state scoped too.
  useLayoutEffect(() => {
    busy.current = false;
    setPending(null);
    setConfirming(null);
    setAnnouncement("");
    const current = scope.current;
    return () => { scope.current = current + 1; };
  }, [removeItems]);

  const execute = useCallback(async (target: Target, deleting: boolean) => {
    if (busy.current) return;
    if (deleting && !isAdmin) {
      const message = uiText("Only administrators can permanently delete Recycle Bin items.");
      setAnnouncement(message);
      toast(uiText("Access denied"), message, "error");
      return;
    }
    const requested = Array.isArray(target) ? target : [target];
    const items = Array.from(new Map(requested.map((item) => [recordKey(item), item])).values());
    if (!items.length) return;

    const startedIn = scope.current;
    busy.current = true;
    const deletingKey = deleting && items.length === 1 ? recordKey(items[0]) : null;
    setPending({ deletingKey });
    if (deletingKey) setConfirming(null);
    setAnnouncement("");
    try {
      const action = deleting ? deleteForeverSingleItem : restoreSingleItem;
      const results: PromiseSettledResult<Error | null>[] = [];
      for (let offset = 0; offset < items.length; offset += BATCH_SIZE) {
        if (offset) await new Promise(resolve => setTimeout(resolve, BATCH_INTERVAL_MS));
        if (startedIn !== scope.current) break;
        const batch = items.slice(offset, offset + BATCH_SIZE);
        results.push(...await Promise.allSettled(batch.map(item => action(item))));
        if (startedIn !== scope.current) break;
      }

      if (startedIn !== scope.current) {
        if (results.some(result => result.status === "fulfilled" && !result.value)) notifyOrphanedWrite();
        return;
      }

      const succeeded: BinItem[] = [];
      const failed: BinItem[] = [];
      const reasons = new Set<string>();
      results.forEach((result, index) => {
        if (result.status === "fulfilled" && !result.value) {
          succeeded.push(items[index]);
          return;
        }
        failed.push(items[index]);
        const error = result.status === "rejected" ? result.reason : result.value;
        reasons.add(error?.message || (deleting ? uiText("Failed to delete item permanently") : uiText("Failed to restore item")));
      });

      const messages: string[] = [];
      if (succeeded.length) {
        removeItems(succeeded);
        messages.push(successMessage(deleting, succeeded.length));
      }
      if (failed.length) {
        messages.push(uiText("{{count}} failed: {{reason}}", { count: failed.length, reason: [...reasons].join("; ") }));
      }
      const message = messages.join(" ");
      setAnnouncement(message);
      if (!failed.length) {
        toast(deleting ? uiText("Deleted forever") : uiText("Restored"), message, "success");
      } else if (succeeded.length) {
        toast(uiText("Partial Success"), message, "warning");
      } else {
        toast(uiText("Error"), message, "error");
      }
      if (!deletingKey) setConfirming(deleting && failed.length ? failed : null);
    } finally {
      if (startedIn === scope.current) {
        busy.current = false;
        setPending(null);
      }
    }
  }, [isAdmin, removeItems]);

  const restore = useCallback((item: BinItem) => execute(item, false), [execute]);
  const handleExecuteDelete = useCallback((target: Target) => execute(target, true), [execute]);
  const handleConfirmDeleteSingle = useCallback((item: BinItem) => {
    if (!busy.current) setConfirming(item);
  }, []);

  return {
    confirming, setConfirming, working: pending !== null, deletingKey: pending?.deletingKey, announcement,
    restore, handleConfirmDeleteSingle, handleExecuteDelete,
  };
}
