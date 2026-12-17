import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import { toast } from "@/components/Toast";
import { MODULES } from "../constants";
import type { BinItem, ModuleCount } from "../types";

export const ALL_BRANCHES = "all";

export function useRecycleBinData() {
  const { userBranchId, userBranchName, targetBranch, isPartnerBranchBlocked, isSuperAdmin, isHrDivision, visibleBranches } = useBranchScope();
  /**
   * Admins who see every branch pick one here, or all of them; it starts on all rather than the branch
   * remembered from other pages, so nothing is hidden by a filter the page does not show.
   * Everyone else stays on their own branch, which the server enforces anyway.
   */
  const canPickBranch = Boolean(isSuperAdmin || isHrDivision);
  const [pickedBranch, setPickedBranch] = useState<string>(ALL_BRANCHES);
  const binBranch = canPickBranch ? pickedBranch : (targetBranch ?? null);

  const [items, setItems] = useState<BinItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  const loadItems = useCallback(async () => {
    if (isPartnerBranchBlocked || !binBranch) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    // The server returns only tables and branches the caller may see.
    let byTable: Record<string, any[]> = {};
    try {
      const query = binBranch === ALL_BRANCHES ? "" : `?branchId=${encodeURIComponent(binBranch)}`;
      byTable = (await api.get<Record<string, any[]>>(`/recycle-bin${query}`)) || {};
    } catch (err: any) {
      toast(appUiText("Error"), err?.message || appUiText("Failed to load the recycle bin."), "error");
    }
    const flat: BinItem[] = [];
    MODULES.forEach((cfg) => {
      (byTable[cfg.table] || []).forEach((r: any) => {
        flat.push({
          table: cfg.table,
          id: r.id,
          label: cfg.label(r),
          detail: cfg.detail(r),
          deleted_at: r.deleted_at,
          deleted_by: r.deleted_by || null,
          raw: r,
        });
      });
    });

    // Merge locally stored soft-deleted offer letters if not already returned by the server
    try {
      const rawLocalOffers = localStorage.getItem("hrm_offer_letters_store");
      if (rawLocalOffers) {
        const localList: any[] = JSON.parse(rawLocalOffers);
        const offerCfg = MODULES.find((m) => m.table === "offer_letters");
        if (offerCfg) {
          localList
            .filter((o) => o.deleted_at && !flat.some((f) => f.id === o.id))
            .forEach((o) => {
              if (binBranch !== ALL_BRANCHES && o.branch_id && o.branch_id !== binBranch) return;
              flat.push({
                table: "offer_letters",
                id: o.id,
                label: offerCfg.label(o),
                detail: offerCfg.detail(o),
                deleted_at: o.deleted_at,
                deleted_by: o.deleted_by || null,
                raw: o,
              });
            });
        }
      }
    } catch (_e) { /* non-critical data enrichment failed; continue with base data */ }

    flat.sort((a, b) => (a.deleted_at < b.deleted_at ? 1 : -1));
    setItems(flat);
    setLoading(false);
  }, [isPartnerBranchBlocked, binBranch]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const filteredItems = useMemo(
    () => (filter === "all" ? items : items.filter((i) => i.table === filter)),
    [items, filter]
  );

  const counts: ModuleCount[] = useMemo(
    () =>
      MODULES.map((m) => ({
        ...m,
        count: items.filter((i) => i.table === m.table).length,
      })).filter((m) => m.count > 0),
    [items]
  );

  return {
    items,
    loading,
    filter,
    setFilter,
    filteredItems,
    counts,
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    targetBranch,
    loadItems,
    canPickBranch,
    binBranch,
    setBinBranch: setPickedBranch,
    branchOptions: visibleBranches,
  };
}
