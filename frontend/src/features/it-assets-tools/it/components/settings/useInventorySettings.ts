import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useRef, useCallback } from "react";
import type { AssetLocation, AssetConditionItem } from "../../types";
import { useBranchScope } from "@/context/BranchContext";
import { usePermissions } from "@/features/auth";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import type { AssetConditionSettings } from "../../hooks/useAssetFormOptions";
import type { SettingsTabType } from "./types";

export function useInventorySettings(canManage: boolean) {
  const { targetBranch, isPartnerBranchBlocked } = useBranchScope();
  const { can } = usePermissions();
  const branchId = !isPartnerBranchBlocked ? targetBranch : null;
  const scope = useRef(branchId);
  scope.current = branchId;
  const requestNumber = useRef(0);
  const pending = useRef(false);
  const [loadedBranch, setLoadedBranch] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTabType>("locations");
  const canManageLocations = canManage && can("branches");
  const canWrite = activeTab === "locations" ? canManageLocations : canManage;
  const [locations, setLocations] = useState<AssetLocation[]>([]);
  const [config, setConfig] = useState<AssetConditionSettings>({ version: null, conditions: [] });
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "Active" | "Inactive">("all");
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formRemark, setFormRemark] = useState("");

  const reload = useCallback(async () => {
    const request = ++requestNumber.current;
    setLocations([]);
    setConfig({ version: null, conditions: [] });
    setLoadError(false);
    setLoading(!!branchId);
    if (!branchId) return;
    try {
      const query = new URLSearchParams({ branchId });
      const [sites, settings] = await Promise.all([
        api.get<Array<{ id: string; name: string; description?: string; branch_id: string }>>(`/reference/work-locations?${query}`),
        api.get<AssetConditionSettings>(`/it/assets/conditions?${query}`),
      ]);
      if (request !== requestNumber.current || scope.current !== branchId) return;
      setLocations(sites.filter(site => site.branch_id === branchId).map(site => ({
        id: site.id, name: site.name, remark: site.description || "", status: "Active",
      })));
      setConfig(settings);
      setLoadedBranch(branchId);
    } catch {
      if (request === requestNumber.current && scope.current === branchId) setLoadError(true);
    } finally {
      if (request === requestNumber.current) setLoading(false);
    }
  }, [branchId]);

  const cancelPending = useCallback(() => { requestNumber.current++; }, []);
  useEffect(() => {
    setIsModalOpen(false);
    void reload();
    return cancelPending;
  }, [reload, cancelPending]);

  const ready = !!branchId && loadedBranch === branchId && !loading && !loadError;
  const handleTabChange = (tab: SettingsTabType) => {
    if (pending.current) return;
    setActiveTab(tab);
    setSearchQuery("");
    setStatusFilter("all");
  };
  const handleOpenAdd = () => {
    if (!ready || !canWrite || pending.current) return;
    setEditingId(null);
    setFormName("");
    setFormRemark("");
    setIsModalOpen(true);
  };
  const handleOpenEdit = (item: AssetLocation | AssetConditionItem) => {
    if (!ready || !canWrite || pending.current) return;
    setEditingId(item.id);
    setFormName(item.name);
    setFormRemark(item.remark || "");
    setIsModalOpen(true);
  };
  const saveConditions = async (conditions: AssetConditionItem[]) => {
    const saved = await api.put<AssetConditionSettings>("/it/assets/conditions", {
      branch_id: branchId, version: config.version, conditions,
    });
    if (scope.current === branchId) setConfig(saved);
  };
  const handleDelete = async (id: string) => {
    if (!ready || !canWrite || pending.current || !await confirmAction(appUiText("Are you sure you want to remove this entry?"))) return;
    pending.current = true;
    setSaving(true);
    try {
      if (activeTab === "locations") {
        await api.delete(`/reference/work-locations/${encodeURIComponent(id)}`);
      } else {
        await saveConditions(config.conditions.filter(condition => condition.id !== id));
      }
      if (scope.current !== branchId) return;
      await reload();
      toast(appUiText("Removed"), appUiText("Entry deleted successfully."), "success");
    } catch (error) {
      toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to delete entry"), "error");
      if (scope.current === branchId) await reload();
    } finally { pending.current = false; setSaving(false); }
  };
  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!formName.trim() || !ready || !canWrite || pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      if (activeTab === "locations") {
        const body = { name: formName.trim(), description: formRemark.trim() };
        if (editingId) await api.put(`/reference/work-locations/${encodeURIComponent(editingId)}`, body);
        else await api.post("/reference/work-locations", { ...body, branch_id: branchId });
      } else {
        const item: AssetConditionItem = {
          id: editingId || crypto.randomUUID(), name: formName.trim(), remark: formRemark.trim(),
          status: config.conditions.find(condition => condition.id === editingId)?.status || "Active",
        };
        await saveConditions(editingId ? config.conditions.map(condition => condition.id === editingId ? item : condition) : [...config.conditions, item]);
      }
      if (scope.current !== branchId) return;
      setIsModalOpen(false);
      await reload();
      toast(appUiText("Saved"), appUiText("Settings saved successfully."), "success");
    } catch (error) {
      toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Failed to save settings"), "error");
      if (scope.current === branchId) await reload();
    } finally { pending.current = false; setSaving(false); }
  };
  const query = searchQuery.trim().toLowerCase();
  const currentItems = !ready ? [] : (activeTab === "locations" ? locations : config.conditions).filter(item =>
    (statusFilter === "all" || item.status === statusFilter) &&
    (!query || item.name.toLowerCase().includes(query) || (item.remark || "").toLowerCase().includes(query)));

  return {
    activeTab, handleTabChange, searchQuery, setSearchQuery, statusFilter, setStatusFilter,
    showStatusMenu, setShowStatusMenu, isModalOpen, setIsModalOpen, formName, setFormName,
    formRemark, setFormRemark, handleOpenAdd, handleOpenEdit, handleDelete, handleSave,
    currentItems, loading, saving, loadError, reload, ready, canManageLocations,
  };
}
