import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useMemo } from "react";
import type { ITAsset } from "../../../types";
import { STANDARD_ASSET_CATEGORIES, type AssetCategoryCardConfig } from "../../../constants";
import type { AssetCategoryFormData } from "../CreateAssetCategoryModal";
import type { CategoryCardWithMetrics } from "./AssetCategoryCardItem";
import type { SubTabType } from "../types";

interface UseAssetCategoriesProps {
  assets: ITAsset[];
}

export function useAssetCategories({ assets }: UseAssetCategoriesProps) {
  const [subTab, setSubTab] = useState<SubTabType>("category");
  const [subTabDirection, setSubTabDirection] = useState<"next" | "prev">("next");

  const handleSelectSubTab = (newSubTab: SubTabType) => {
    setSubTabDirection(newSubTab === "setting" ? "next" : "prev");
    setSubTab(newSubTab);
  };

  const [categoriesList, setCategoriesList] = useState<AssetCategoryCardConfig[]>(() => {
    const saved = localStorage.getItem("hr_asset_categories_custom");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return STANDARD_ASSET_CATEGORIES;
      }
    }
    return STANDARD_ASSET_CATEGORIES;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [featureFilter, setFeatureFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);

  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AssetCategoryCardConfig | null>(null);

  const saveCategories = (newList: AssetCategoryCardConfig[]) => {
    setCategoriesList(newList);
    try {
      localStorage.setItem("hr_asset_categories_custom", JSON.stringify(newList));
    } catch (e) {
      console.error("Failed to save categories:", e);
    }
  };

  const handleCreateOrUpdateCategory = (data: AssetCategoryFormData) => {
    const badges: string[] = [];
    if (data.trackSerialNumber) badges.push("Track Serial Number");
    if (data.trackWarranty) badges.push("Track Warranty");
    if (data.trackTagging) badges.push("Track Tagging");
    if (data.allowRequest) badges.push("Allow Request");
    if (data.manageQuantity) badges.push("Manage Quantity");

    if (editingCategory) {
      const updated = categoriesList.map((c) =>
        c.id === editingCategory.id
          ? {
              ...c,
              name: data.name,
              subType: data.type,
              tag: data.tag,
              manageQuantity: data.manageQuantity,
              allowRequest: data.allowRequest,
              trackSerialNumber: data.trackSerialNumber,
              trackWarranty: data.trackWarranty,
              trackTagging: data.trackTagging,
              serialNumber: data.serialNumber,
              sellerName: data.sellerName,
              invoiceRef: data.invoiceRef,
              serialNumbersList: data.serialNumbersList,
              imageUrl: data.imageUrl,
              attachments: data.attachments,
              trackingBadges: badges,
            }
          : c
      );
      saveCategories(updated);
      setEditingCategory(null);
    } else {
      const newCat: AssetCategoryCardConfig = {
        id: `cat_${Date.now()}`,
        name: data.name,
        subType: data.type,
        tag: data.tag,
        manageQuantity: data.manageQuantity,
        allowRequest: data.allowRequest,
        trackSerialNumber: data.trackSerialNumber,
        trackWarranty: data.trackWarranty,
        trackTagging: data.trackTagging,
        serialNumber: data.serialNumber,
        sellerName: data.sellerName,
        invoiceRef: data.invoiceRef,
        serialNumbersList: data.serialNumbersList,
        imageUrl: data.imageUrl,
        attachments: data.attachments,
        trackingBadges: badges,
        keywords: [data.name.toLowerCase(), data.type.toLowerCase(), (data.sellerName || "").toLowerCase()],
        status: "Active",
      };
      saveCategories([...categoriesList, newCat]);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (await confirmAction(appUiText("Are you sure you want to remove this asset category?"))) {
      const updated = categoriesList.filter((c) => c.id !== id);
      saveCategories(updated);
    }
  };

  const categoryCardsWithMetrics: CategoryCardWithMetrics[] = useMemo(() => {
    return categoriesList.map((cfg) => {
      const matchedAssets = assets.filter((a) => {
        const rawCat = (a.category || "").trim().toLowerCase();
        const targetName = cfg.name.trim().toLowerCase();

        if (rawCat && rawCat === targetName) return true;

        const targetPrefix = targetName.split(":")[0]?.trim();
        if (rawCat && targetPrefix && rawCat.startsWith(targetPrefix)) {
          return true;
        }

        if (!a.category && a.type) {
          const t = a.type.toLowerCase();
          if (cfg.id === "contact_phone_sim" && (t === "mobile" || t === "phone")) return true;
          if (cfg.id === "laptop_bundle" && t === "laptop") return true;
          if (cfg.id === "desktop_bundle" && t === "desktop") return true;
          if (cfg.id === "displays" && t === "display") return true;
          if (cfg.id === "peripherals" && t === "peripheral") return true;
          if (cfg.id === "furniture" && t === "furniture") return true;
          if (cfg.id === "server_network" && (t === "server" || t === "network")) return true;
        }

        return false;
      });

      const total = matchedAssets.length;
      let assigned = 0;
      let issue = 0;
      let available = 0;

      matchedAssets.forEach((a) => {
        if (a.status === "active" || !!a.employee_id) {
          assigned++;
        } else if (a.status === "maintenance" || (a.status as string) === "damaged") {
          issue++;
        } else {
          available++;
        }
      });

      return {
        ...cfg,
        metrics: { total, assigned, issue, available },
      };
    });
  }, [categoriesList, assets]);

  const filteredCards = useMemo(() => {
    return categoryCardsWithMetrics.filter((c) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = c.name.toLowerCase().includes(q);
        const matchType = c.subType.toLowerCase().includes(q);
        const matchTag = (c.tag || "").toLowerCase().includes(q);
        const matchBadges = c.trackingBadges?.some((b) => b.toLowerCase().includes(q));
        if (!matchName && !matchType && !matchTag && !matchBadges) return false;
      }

      if (featureFilter !== "All") {
        if (featureFilter === "Track Serial Number" && !c.trackSerialNumber && !c.trackingBadges?.includes("Track Serial Number")) return false;
        if (featureFilter === "Track Warranty" && !c.trackWarranty && !c.trackingBadges?.includes("Track Warranty")) return false;
        if (featureFilter === "Track Tagging" && !c.trackTagging && !c.trackingBadges?.includes("Track Tagging")) return false;
        if (featureFilter === "Allow Request" && !c.allowRequest && !c.trackingBadges?.includes("Allow Request")) return false;
        if (featureFilter === "Manage Quantity" && !c.manageQuantity && !c.trackingBadges?.includes("Manage Quantity")) return false;
      }

      if (statusFilter !== "All") {
        const currentStatus = c.status || "Active";
        if (currentStatus !== statusFilter) return false;
      }

      return true;
    });
  }, [categoryCardsWithMetrics, searchQuery, featureFilter, statusFilter]);

  return {
    subTab,
    subTabDirection,
    handleSelectSubTab,
    categoriesList,
    saveCategories,
    handleCreateOrUpdateCategory,
    handleDeleteCategory,
    searchQuery,
    setSearchQuery,
    featureFilter,
    setFeatureFilter,
    statusFilter,
    setStatusFilter,
    activeMenuId,
    setActiveMenuId,
    showCategoryDropdown,
    setShowCategoryDropdown,
    showCategoryModal,
    setShowCategoryModal,
    editingCategory,
    setEditingCategory,
    filteredCards,
  };
}
