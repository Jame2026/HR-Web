import { useState, useEffect, useMemo, useRef } from "react";
import { DEFAULT_MISSION_TYPES, MISSION_TYPES_STORAGE_KEY, type MissionTypeOption } from "../types";
import { fetchMissionTypes, saveMissionTypes } from "../services/missionService";
import { toast } from "@/components/Toast";

export function useMissionSettings() {
  const [types, setTypes] = useState<MissionTypeOption[]>(() => {
    try {
      const stored = localStorage.getItem(MISSION_TYPES_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_MISSION_TYPES;
  });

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

  const saveTypes = (newTypes: MissionTypeOption[]) => {
    setTypes(newTypes);
    try {
      localStorage.setItem(MISSION_TYPES_STORAGE_KEY, JSON.stringify(newTypes));
    } catch {
      /* ignore */
    }
    saveMissionTypes(newTypes).catch((err) => {
      console.warn("Failed to persist mission types to database:", err);
    });
  };

  useEffect(() => {
    let active = true;
    fetchMissionTypes().then((data) => {
      if (active && data && data.length > 0) {
        setTypes(data);
      }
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast("Validation", "Please enter Mission Type Name", "error");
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
      saveTypes(updated);
      toast("Saved", "Mission type updated successfully.", "success");
    } else {
      const newType: MissionTypeOption = {
        id: String(Date.now()),
        code: (code.trim() || `MT${types.length + 1}`).toUpperCase(),
        name: name.trim(),
        remark: remark.trim(),
        description: remark.trim(),
        status,
      };
      saveTypes([...types, newType]);
      toast("Created", "New mission type added.", "success");
    }
    setModalOpen(false);
  };

  const handleToggleStatus = (t: MissionTypeOption) => {
    const isCurrentlyActive = (t.status || "").toLowerCase() === "active";
    const nextStatus: MissionTypeOption["status"] = isCurrentlyActive ? "Disabled" : "Active";
    const updated = types.map((item) =>
      item.id === t.id ? { ...item, status: nextStatus } : item
    );
    saveTypes(updated);
    toast("Status Updated", `${t.name} set to ${nextStatus}`, "info");
    setActiveActionId(null);
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("Are you sure you want to delete this mission type?")) return;
    const filtered = types.filter((t) => t.id !== id);
    saveTypes(filtered);
    toast("Deleted", "Mission type removed.", "success");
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

