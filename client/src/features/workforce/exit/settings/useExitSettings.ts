import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useExitTypesMutations } from "./useExitTypesMutations";
import { useExitReasonTypesMutations } from "./useExitReasonTypesMutations";
import {
  DEFAULT_EXIT_TYPES,
  DEFAULT_REASON_TYPES,
  type ExitTypeSetting,
  type ExitReasonTypeSetting,
  type ExitSettingTab,
} from "./types";

export const EXIT_TYPES_STORAGE_KEY = "hr_exit_types_settings";
export const REASON_TYPES_STORAGE_KEY = "hr_exit_reason_types_settings";

export function getStoredExitTypes(): ExitTypeSetting[] {
  try {
    const saved = localStorage.getItem(EXIT_TYPES_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_EXIT_TYPES;
}

export function getStoredReasonTypes(): ExitReasonTypeSetting[] {
  try {
    const saved = localStorage.getItem(REASON_TYPES_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_REASON_TYPES;
}

export function useExitSettings() {
  const [activeTab, setActiveTab] = useState<ExitSettingTab>("exit-type");
  const [exitTypes, setExitTypes] = useState<ExitTypeSetting[]>(() => getStoredExitTypes());
  const [reasonTypes, setReasonTypes] = useState<ExitReasonTypeSetting[]>(() => getStoredReasonTypes());
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  const loadData = useCallback(async () => {
    try {
      const [{ data: typesData, error: typesErr }, { data: reasonsData, error: reasonsErr }] =
        await Promise.all([
          supabase
            .from("exit_types")
            .select("*")
            .order("display_order", { ascending: true })
            .order("name", { ascending: true }),
          supabase
            .from("exit_reason_types")
            .select("*")
            .order("display_order", { ascending: true })
            .order("name", { ascending: true }),
        ]);

      if (!typesErr && typesData && typesData.length > 0) {
        setExitTypes(typesData);
        localStorage.setItem(EXIT_TYPES_STORAGE_KEY, JSON.stringify(typesData));
      } else {
        const stored = getStoredExitTypes();
        setExitTypes(stored);
      }

      if (!reasonsErr && reasonsData && reasonsData.length > 0) {
        setReasonTypes(reasonsData);
        localStorage.setItem(REASON_TYPES_STORAGE_KEY, JSON.stringify(reasonsData));
      } else {
        const stored = getStoredReasonTypes();
        setReasonTypes(stored);
      }
    } catch {
      setExitTypes(getStoredExitTypes());
      setReasonTypes(getStoredReasonTypes());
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
  } = useExitTypesMutations(exitTypes, setExitTypes, loadData);

  const {
    saving: savingReason,
    saveReasonType,
    toggleReasonTypeStatus,
    deleteReasonType,
  } = useExitReasonTypesMutations(reasonTypes, setReasonTypes, loadData);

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
