import { useState, useEffect, useCallback, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import { useExitTypesMutations } from "./useExitTypesMutations";
import { useExitReasonTypesMutations } from "./useExitReasonTypesMutations";
import {
  type ExitTypeSetting,
  type ExitReasonTypeSetting,
  type ExitSettingTab,
} from "./types";

export function useExitSettings() {
  const [activeTab, setActiveTab] = useState<ExitSettingTab>("exit-type");
  const [exitTypes, setExitTypes] = useState<ExitTypeSetting[]>([]);
  const [reasonTypes, setReasonTypes] = useState<ExitReasonTypeSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [typesData, reasonsData] = await Promise.all([
        api.get<ExitTypeSetting[]>("/hr/exit-types"),
        api.get<ExitReasonTypeSetting[]>("/hr/exit-reason-types"),
      ]);
      setExitTypes(typesData);
      setReasonTypes(reasonsData);
    } catch (error) {
      console.error("Failed to load exit settings:", error);
    } finally {
      setLoading(false);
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
    saveExitType,
    toggleExitTypeStatus,
    deleteExitType,
    saveReasonType,
    toggleReasonTypeStatus,
    deleteReasonType,
  };
}
