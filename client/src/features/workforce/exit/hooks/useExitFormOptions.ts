import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { getStoredExitTypes, getStoredReasonTypes } from "../settings/useExitSettings";

export interface ExitOptionItem {
  id: string;
  name: string;
  code?: string | null;
}

function getFallbackExitTypes(): ExitOptionItem[] {
  return getStoredExitTypes()
    .filter((t) => t.status === "active")
    .map((t) => ({ id: t.name.toLowerCase().replace(/\s+/g, "_"), name: t.name, code: t.name }));
}

function getFallbackReasonTypes(): ExitOptionItem[] {
  return getStoredReasonTypes()
    .filter((t) => t.status === "active")
    .map((t) => ({ id: t.name.toLowerCase().replace(/\s+/g, "_"), name: t.name }));
}

export function useExitFormOptions() {
  const [exitTypes, setExitTypes] = useState<ExitOptionItem[]>(getFallbackExitTypes);
  const [reasonTypes, setReasonTypes] = useState<ExitOptionItem[]>(getFallbackReasonTypes);
  const [loading, setLoading] = useState(true);

  const fetchOptions = useCallback(async () => {
    try {
      setLoading(true);
      const [
        { data: typesData, error: typesErr },
        { data: reasonsData, error: reasonsErr },
      ] = await Promise.all([
        supabase
          .from("exit_types")
          .select("id, name, code, status, display_order")
          .eq("status", "active")
          .order("display_order", { ascending: true })
          .order("name", { ascending: true }),
        supabase
          .from("exit_reason_types")
          .select("id, name, status, display_order")
          .eq("status", "active")
          .order("display_order", { ascending: true })
          .order("name", { ascending: true }),
      ]);

      if (!typesErr && typesData && typesData.length > 0) {
        const seen = new Set<string>();
        const uniqueTypes: ExitOptionItem[] = [];
        for (const item of typesData) {
          const key = (item.name || "").trim().toLowerCase();
          if (key && !seen.has(key)) {
            seen.add(key);
            uniqueTypes.push({ id: item.id, name: item.name, code: item.code });
          }
        }
        if (uniqueTypes.length > 0) setExitTypes(uniqueTypes);
      } else {
        setExitTypes(getFallbackExitTypes());
      }

      if (!reasonsErr && reasonsData && reasonsData.length > 0) {
        const seen = new Set<string>();
        const uniqueReasons: ExitOptionItem[] = [];
        for (const item of reasonsData) {
          const key = (item.name || "").trim().toLowerCase();
          if (key && !seen.has(key)) {
            seen.add(key);
            uniqueReasons.push({ id: item.id, name: item.name });
          }
        }
        if (uniqueReasons.length > 0) setReasonTypes(uniqueReasons);
      } else {
        setReasonTypes(getFallbackReasonTypes());
      }
    } catch {
      setExitTypes(getFallbackExitTypes());
      setReasonTypes(getFallbackReasonTypes());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOptions();
  }, [fetchOptions]);

  return {
    exitTypes,
    reasonTypes,
    loading,
    refreshOptions: fetchOptions,
  };
}
