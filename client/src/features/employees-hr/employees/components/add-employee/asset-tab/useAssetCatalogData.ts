import { useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { STANDARD_ASSET_CATEGORIES } from "@/features/operations/it/constants";
import type { AvailableAssetItem } from "./types";

export function useAssetCatalogData(branchId?: string | null) {
  const [assets, setAssets] = useState<AvailableAssetItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    try {
      const query = branchId ? `?branchId=${encodeURIComponent(branchId)}` : "";
      const rows = await api.get<Array<{
        id: string; name: string; asset_tag?: string | null; type?: string | null; category?: string | null;
        serial_number?: string | null; branch_id?: string | null; status: string; branches?: { name: string } | null;
      }>>(`/employees/assets/catalog${query}`);
      const catalog = rows.map((asset) => {
        const matchingCat = STANDARD_ASSET_CATEGORIES.find(
          (category) => category.name === asset.category || category.id === asset.category || category.keywords.some((keyword) => asset.name.toLowerCase().includes(keyword))
        );
        return {
          id: asset.id,
          name: asset.name,
          category: asset.category || matchingCat?.name || "Uncategorized",
          subType: matchingCat?.subType || "Electronic Hardware",
          tag: asset.asset_tag || "N/A",
          serial: asset.serial_number || undefined,
          branch_id: asset.branch_id || undefined,
          branch_name: asset.branches?.name || null,
          status: asset.status || "inventory",
        };
      });
      setAssets(catalog);
    } catch (err) {
      console.warn("Could not load it_assets from DB:", err);
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  return {
    assets,
    loading,
    refreshAssets: fetchAssets,
  };
}
