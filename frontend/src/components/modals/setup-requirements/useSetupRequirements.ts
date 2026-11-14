import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import {
  ONBOARDING_DOCUMENT_TEMPLATES,
} from "@/lib/onboarding";

export function useSetupRequirements(
  isOpen: boolean,
  onboardingRequestId: string,
  employeeName: string,
  onClose: () => void,
  onSaved?: () => void
) {
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const loadRequirements = useCallback(async () => {
    if (!onboardingRequestId) return;
    setLoading(true);
    try {
      const result = await api.get<{ selectedNames: string[] }>(`/onboarding/requests/${encodeURIComponent(onboardingRequestId)}/requirements`);
      setSelectedItems(new Set(result.selectedNames || []));
    } catch (err) {
      console.error("Failed to load existing requirements:", err);
    } finally {
      setLoading(false);
    }
  }, [onboardingRequestId]);

  useEffect(() => {
    if (isOpen) {
      loadRequirements();
      setSearchQuery("");
    }
  }, [isOpen, loadRequirements]);

  const toggleItem = (name: string) => {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const selectAll = () => {
    const all = new Set<string>();
    Object.values(ONBOARDING_DOCUMENT_TEMPLATES).forEach((list) => {
      list.forEach((name) => all.add(name));
    });
    setSelectedItems(all);
  };

  const clearAll = () => setSelectedItems(new Set());

  const toggleStage = (stageKey: string) => {
    const list = ONBOARDING_DOCUMENT_TEMPLATES[stageKey] || [];
    const allSelected = list.every((item) => selectedItems.has(item));
    setSelectedItems((prev) => {
      const next = new Set(prev);
      list.forEach((item) => {
        if (allSelected) next.delete(item);
        else next.add(item);
      });
      return next;
    });
  };

  const handleSave = async () => {
    if (!onboardingRequestId) return;
    setSaving(true);

    try {
      await api.put(`/onboarding/requests/${encodeURIComponent(onboardingRequestId)}/requirements`, {
        selectedNames: Array.from(selectedItems),
      });

      toast(appUiText("Requirements Saved"), appUiText("Updated onboarding requirements for {{value0}}", { value0: (employeeName) }), "success");
      onSaved?.();
      onClose();
    } catch (err) {
      console.error("Failed to save requirements:", err);
      toast(appUiText("Error"), appUiText("Failed to update requirements"), "error");
    } finally {
      setSaving(false);
    }
  };

  const totalPossible = useMemo(() => {
    let count = 0;
    Object.values(ONBOARDING_DOCUMENT_TEMPLATES).forEach((list) => {
      count += list.length;
    });
    return count;
  }, []);

  return {
    selectedItems,
    loading,
    saving,
    searchQuery,
    setSearchQuery,
    toggleItem,
    selectAll,
    clearAll,
    toggleStage,
    handleSave,
    totalPossible,
  };
}
