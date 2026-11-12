import { useState, useEffect, useCallback, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import { useExitTypesMutations } from "./useExitTypesMutations";
import { useExitReasonTypesMutations } from "./useExitReasonTypesMutations";
import {
  type ExitTypeSetting,
  type ExitReasonTypeSetting,
  type ExitSettingTab,
  type ExitStatusTypeSetting,
  DEFAULT_EXIT_STATUS_TYPES,
} from "./types";

export function useExitSettings() {
  const [activeTab, setActiveTab] = useState<ExitSettingTab>("exit-type");
  const [exitTypes, setExitTypes] = useState<ExitTypeSetting[]>([]);
  const [reasonTypes, setReasonTypes] = useState<ExitReasonTypeSetting[]>([]);
  const [statusTypes, setStatusTypes] = useState<ExitStatusTypeSetting[]>([]);
  const [savingStatusTypes, setSavingStatusTypes] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [typesData, reasonsData, statusRows] = await Promise.all([
        api.get<ExitTypeSetting[]>("/hr/exit-types"),
        api.get<ExitReasonTypeSetting[]>("/hr/exit-reason-types"),
        api.get<Array<{ key: string; value: string }>>("/settings/system?keys=exit_status_types"),
      ]);
      setExitTypes(typesData);
      setReasonTypes(reasonsData);
      const savedStatuses = JSON.parse(statusRows.find((row) => row.key === "exit_status_types")?.value || "null");
      setStatusTypes(normalizeStatuses(savedStatuses));
    } catch (error) {
      console.error("Failed to load exit settings:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const saveStatusTypes = useCallback(async (next: ExitStatusTypeSetting[]) => {
    setSavingStatusTypes(true);
    try {
      await api.put("/settings/system", { entries: [{ key: "exit_status_types", value: JSON.stringify(next), type: "json" }] });
      setStatusTypes(next);
      return true;
    } catch (error) {
      console.error("Failed to save exit status types:", error);
      return false;
    } finally {
      setSavingStatusTypes(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const {
    saving: savingType,
    saveExitType,
    toggleExitTypeStatus,
    deleteExitType,
  } = useExitTypesMutations(exitTypes, loadData);

  const {
    saving: savingReason,
    saveReasonType,
    toggleReasonTypeStatus,
    deleteReasonType,
  } = useExitReasonTypesMutations(reasonTypes, loadData);

  const saving = savingType || savingReason;

  const filteredExitTypes = useMemo(() => {
    return exitTypes.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch = !q || item.name.toLowerCase().includes(q) || (item.code && item.code.toLowerCase().includes(q));
      const matchStatus = statusFilter === "all" || item.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [exitTypes, searchQuery, statusFilter]);

  const filteredReasonTypes = useMemo(() => {
    return reasonTypes.filter((item) => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.code && item.code.toLowerCase().includes(q)) ||
        (item.remark && item.remark.toLowerCase().includes(q));
      const matchStatus = statusFilter === "all" || item.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [reasonTypes, searchQuery, statusFilter]);

  return {
    activeTab,
    setActiveTab,
    loading,
    saving,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    filteredExitTypes,
    filteredReasonTypes,
    statusTypes,
    saveStatusTypes,
    savingStatusTypes,
    saveExitType,
    toggleExitTypeStatus,
    deleteExitType,
    saveReasonType,
    toggleReasonTypeStatus,
    deleteReasonType,
  };
}

function normalizeStatuses(value: unknown): ExitStatusTypeSetting[] {
  if (!Array.isArray(value)) return DEFAULT_EXIT_STATUS_TYPES;
  return value.filter((item): item is { name: string; status?: string; color?: string } => Boolean(item && typeof item.name === "string" && item.name.trim())).map((item) => ({
    name: item.name.trim(),
    status: item.status === "inactive" ? "inactive" : "active",
    color: /^#[0-9a-f]{6}$/i.test(item.color || "") ? item.color! : DEFAULT_EXIT_STATUS_TYPES.find((defaultItem) => defaultItem.name.toLowerCase() === item.name.trim().toLowerCase())?.color || "#64748b",
  }));
}
