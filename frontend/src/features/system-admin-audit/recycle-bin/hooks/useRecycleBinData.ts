import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useLayoutEffect, useCallback, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import { toast } from "@/components/Toast";
import { createRecycleBinReads, recycleBinEndpoint } from "./recycleBinReads";
import { MODULES } from "../constants";
import { recordKey } from "../timeline";
import type { BinItem, ModuleCount } from "../types";

export const ALL_BRANCHES = "all";


const EMPTY_ITEMS: BinItem[] = [];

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

  const [rows, setItems] = useState<BinItem[] | null>(null);
  const items = rows ?? EMPTY_ITEMS;
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  const read = useCallback(async (silent: boolean, isCurrent: () => boolean) => {
    if (!silent) setLoadError("");
    if (isPartnerBranchBlocked || !binBranch) {
      setItems([]);
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    // The server returns only tables and branches the caller may see.
    let failed = false;
    const flat: BinItem[] = [];
    try {
      const endpoint = recycleBinEndpoint(binBranch === ALL_BRANCHES ? undefined : binBranch);
      const byTable = await api.get<Record<string, any[]>>(endpoint);
      if (!isCurrent()) return;
      if (silent && (!byTable || typeof byTable !== "object" || Array.isArray(byTable))) return;
      MODULES.forEach((cfg) => {
        (byTable?.[cfg.table] || []).forEach((r: any) => {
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
    } catch (err) {
      if (!isCurrent() || silent) return;
      failed = true;
      flat.length = 0;
      const message = (err instanceof Error && err.message) || appUiText("Failed to load the recycle bin.");
      setLoadError(message);
      toast(appUiText("Error"), message, "error");
    }

    // Merge locally stored soft-deleted offer letters if not already returned by the server
    try {
      const rawLocalOffers = localStorage.getItem("hrm_offer_letters_store");
      if (rawLocalOffers) {
        const localList: any[] = JSON.parse(rawLocalOffers);
        const offerCfg = MODULES.find((m) => m.table === "offer_letters");
        if (offerCfg) {
          localList
            .filter((o) => o.deleted_at && !flat.some((f) => f.table === "offer_letters" && String(f.id) === String(o.id)))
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

    // Local offers can populate an initial offline view, but never replace a known snapshot.
    if (silent) setLoadError("");
    setItems((previous) => failed ? previous ?? flat : flat);
    setLoading(false);
  }, [isPartnerBranchBlocked, binBranch]);

  const { mount, loadItems, reconcile } = useMemo(() => createRecycleBinReads(read), [read]);

  useLayoutEffect(() => {
    setItems(null);
    return mount();
  }, [mount]);

  const removeItems = useCallback((removed: BinItem[]) => {
    reconcile();
    setLoading(false);
    const keys = new Set(removed.map(recordKey));
    setItems((previous) => previous?.filter((item) => !keys.has(recordKey(item))) ?? null);
  }, [reconcile]);

  useLayoutEffect(() => {
    if (rows && filter !== "all" && !rows.some((item) => item.table === filter)) {
      setFilter("all");
    }
  }, [rows, filter]);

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
    loadError,
    removeItems,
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
