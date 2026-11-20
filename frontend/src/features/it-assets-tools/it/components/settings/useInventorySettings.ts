import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useMemo } from "react";
import type { AssetLocation, AssetConditionItem } from "../../types";
import { toast } from "@/components/Toast";
import type { SettingsTabType } from "./types";

export function useInventorySettings() {
  const [activeTab, setActiveTab] = useState<SettingsTabType>("locations");
  const [locations, setLocations] = useState<AssetLocation[]>([]);
  const [conditions, setConditions] = useState<AssetConditionItem[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Active" | "Inactive">("all");
  const [showStatusMenu, setShowStatusMenu] = useState(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formRemark, setFormRemark] = useState("");

  const filteredLocations = useMemo(() => {
    return locations.filter((loc) => {
      if (statusFilter !== "all" && loc.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return loc.name.toLowerCase().includes(q) || (loc.remark || "").toLowerCase().includes(q);
      }
      return true;
    });
  }, [locations, statusFilter, searchQuery]);

  const filteredConditions = useMemo(() => {
    return conditions.filter((cond) => {
      if (statusFilter !== "all" && cond.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return cond.name.toLowerCase().includes(q) || (cond.remark || "").toLowerCase().includes(q);
      }
      return true;
    });
  }, [conditions, statusFilter, searchQuery]);

  const handleTabChange = (tab: SettingsTabType) => {
    setActiveTab(tab);
    setSearchQuery("");
    setStatusFilter("all");
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormName("");
    setFormRemark("");
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: AssetLocation | AssetConditionItem) => {
    setEditingId(item.id);
    setFormName(item.name);
    setFormRemark(item.remark || "");
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!await confirmAction(appUiText("Are you sure you want to remove this entry?"))) return;
    if (activeTab === "locations") {
      setLocations((prev) => prev.filter((l) => l.id !== id));
      toast(appUiText("Location Removed"), appUiText("Location deleted successfully."), "success");
    } else {
      setConditions((prev) => prev.filter((c) => c.id !== id));
      toast(appUiText("Condition Removed"), appUiText("Condition deleted successfully."), "success");
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast(appUiText("Required Field"), appUiText("Please enter a name."), "error");
      return;
    }

    if (activeTab === "locations") {
      if (editingId) {
        setLocations((prev) =>
          prev.map((l) => (l.id === editingId ? { ...l, name: formName, remark: formRemark } : l))
        );
        toast(appUiText("Location Updated"), appUiText("Location details saved."), "success");
      } else {
        const newLoc: AssetLocation = {
          id: `loc-${Date.now()}`,
          name: formName,
          remark: formRemark,
          status: "Active",
        };
        setLocations((prev) => [...prev, newLoc]);
        toast(appUiText("Location Created"), appUiText("New location added successfully."), "success");
      }
    } else {
      if (editingId) {
        setConditions((prev) =>
          prev.map((c) => (c.id === editingId ? { ...c, name: formName, remark: formRemark } : c))
        );
        toast(appUiText("Condition Updated"), appUiText("Condition details saved."), "success");
      } else {
        const newCond: AssetConditionItem = {
          id: `cond-${Date.now()}`,
          name: formName,
          remark: formRemark,
          status: "Active",
        };
        setConditions((prev) => [...prev, newCond]);
        toast(appUiText("Condition Created"), appUiText("New condition added successfully."), "success");
      }
    }

    setIsModalOpen(false);
  };

  const currentItems = activeTab === "locations" ? filteredLocations : filteredConditions;

  return {
    activeTab,
    handleTabChange,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    showStatusMenu,
    setShowStatusMenu,
    isModalOpen,
    setIsModalOpen,
    formName,
    setFormName,
    formRemark,
    setFormRemark,
    handleOpenAdd,
    handleOpenEdit,
    handleDelete,
    handleSave,
    currentItems,
  };
}
