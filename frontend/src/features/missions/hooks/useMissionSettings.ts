import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, useRef } from "react";
import type { MissionTypeOption } from "../types";
import { fetchMissionTypes, saveMissionTypes } from "../services/missionService";
import { toast } from "@/components/Toast";

export function useMissionSettings() {
  const [types, setTypes] = useState<MissionTypeOption[]>([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef<HTMLDivElement>(null);

  const [activeActionId, setActiveActionId] = useState<string | null>(null);

  // Modal form states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<MissionTypeOption | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [remark, setRemark] = useState("");
  const [status, setStatus] = useState<"Active" | "Disabled">("Active");

  const persistTypes = async (newTypes: MissionTypeOption[]) => {
    try {
      const saved = await saveMissionTypes(newTypes);
      setTypes(saved);
      return true;
    } catch (error) {
      toast(appUiText("Save failed"), error instanceof Error ? error.message : appUiText("Could not save mission types."), "error");
      return false;
    }
  };

  useEffect(() => {
    let active = true;
    fetchMissionTypes().then((data) => {
      if (active) setTypes(data);
    }).catch(() => { /* ignore */ });
    return () => { active = false; };
  }, []);

  const handleOpenAdd = () => {
    setEditingType(null);
    setCode("");
    setName("");
    setRemark("");
    setStatus("Active");
    setModalOpen(true);
  };

  const handleOpenEdit = (t: MissionTypeOption) => {
    setEditingType(t);
    setCode(t.code || "");
    setName(t.name);
    setRemark(t.remark || t.description || "");
    const normalizedStatus = (t.status || "").toLowerCase() === "disabled" ? "Disabled" : "Active";
    setStatus(normalizedStatus);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast(appUiText("Validation"), appUiText("Please enter Mission Type Name"), "error");
      return;
    }

    if (editingType) {
      const updated = types.map((t) =>
        t.id === editingType.id
          ? {
              ...t,
              code: code.trim().toUpperCase(),
              name: name.trim(),
              remark: remark.trim(),
              description: remark.trim(),
              status,
            }
          : t
      );
      if (!await persistTypes(updated)) return;
      toast(appUiText("Saved"), appUiText("Mission type updated successfully."), "success");
    } else {
      const newType: MissionTypeOption = {
        id: String(Date.now()),
        code: (code.trim() || `MT${types.length + 1}`).toUpperCase(),
        name: name.trim(),
        remark: remark.trim(),
        description: remark.trim(),
        status,
      };
      if (!await persistTypes([...types, newType])) return;
      toast(appUiText("Created"), appUiText("New mission type added."), "success");
    }
    setModalOpen(false);
  };

  const handleToggleStatus = async (t: MissionTypeOption) => {
    const isCurrentlyActive = (t.status || "").toLowerCase() === "active";
    const nextStatus: MissionTypeOption["status"] = isCurrentlyActive ? "Disabled" : "Active";
    const updated = types.map((item) =>
      item.id === t.id ? { ...item, status: nextStatus } : item
    );
    if (!await persistTypes(updated)) return;
    toast(appUiText("Status Updated"), appUiText("{{value0}} set to {{value1}}", { value0: (t.name), value1: (nextStatus) }), "info");
    setActiveActionId(null);
  };

  const handleDelete = async (id: string) => {
    if (!await confirmAction(appUiText("Are you sure you want to delete this mission type?"))) return;
    const filtered = types.filter((t) => t.id !== id);
    if (!await persistTypes(filtered)) return;
    toast(appUiText("Deleted"), appUiText("Mission type removed."), "success");
    setActiveActionId(null);
  };

  const filteredTypes = useMemo(() => {
    const term = search.toLowerCase().trim();
    return types.filter((t) => {
      const matchesSearch =
        !term ||
        (t.code || "").toLowerCase().includes(term) ||
        (t.name || "").toLowerCase().includes(term) ||
        (t.remark || t.description || "").toLowerCase().includes(term);

      const isCurrentActive = (t.status || "").toLowerCase() === "active";
      let matchesStatus = true;
      if (statusFilter === "active") matchesStatus = isCurrentActive;
      else if (statusFilter === "disabled") matchesStatus = !isCurrentActive;

      return matchesSearch && matchesStatus;
    });
  }, [types, search, statusFilter]);

  return {
    types,
    filteredTypes,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    isStatusDropdownOpen,
    setIsStatusDropdownOpen,
    statusDropdownRef,
    activeActionId,
    setActiveActionId,
    modalOpen,
    setModalOpen,
    editingType,
    code,
    setCode,
    name,
    setName,
    remark,
    setRemark,
    status,
    setStatus,
    handleOpenAdd,
    handleOpenEdit,
    handleSave,
    handleToggleStatus,
    handleDelete,
  };
}

