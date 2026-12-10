import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useRef, useCallback } from "react";
import type { Candidate } from "../../../types";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { HIRING_STEPS, type HiringStepId, type EditHiringFormData } from "./types";
import { createHiringUpdatePayload } from "./hiringFormDefaults";

interface UseHiringAutoSaveProps {
  isOpen: boolean;
  candidate: Candidate;
  formData: EditHiringFormData;
  isDirtyRef: React.MutableRefObject<boolean>;
  onSaved: (updatedCandidate: Partial<Candidate>) => void;
  onClose: () => void;
}

export function useHiringAutoSave({
  isOpen,
  candidate,
  formData,
  isDirtyRef,
  onSaved,
  onClose,
}: UseHiringAutoSaveProps) {
  const [activeTab, setActiveTab] = useState<HiringStepId>("personal");
  const [saving, setSaving] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(true);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const formDataRef = useRef(formData);
  formDataRef.current = formData;
  const candidateRef = useRef(candidate);
  candidateRef.current = candidate;
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  useEffect(() => {
    if (isOpen) {
      setActiveTab("personal");
      setAutoSaveStatus("idle");
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  const currentStepIndex = HIRING_STEPS.findIndex((s) => s.id === activeTab);

  const saveHiringInfo = useCallback(
    async (isManual: boolean = false) => {
      const currentForm = formDataRef.current;
      const currentCand = candidateRef.current;

      if (isManual) {
        if (!currentForm.full_name.trim()) {
          toast(appUiText("Validation Error"), appUiText("Full Name is required."), "error");
          setActiveTab("personal");
          return false;
        }
        if (!currentForm.email.trim()) {
          toast(appUiText("Validation Error"), appUiText("Email is required."), "error");
          setActiveTab("contact");
          return false;
        }
        setSaving(true);
      } else {
        if (!isDirtyRef.current) return false;
        setAutoSaveStatus("saving");
      }

      try {
        const updatePayload = createHiringUpdatePayload(currentForm);
        await api.put(`/recruitment/candidates/${currentCand.id}/profile`, updatePayload);

        isDirtyRef.current = false;
        onSavedRef.current(updatePayload);
        setLastSavedAt(new Date());

        if (isManual) {
          toast(appUiText("Hiring Information Saved"), appUiText("All 33 fields updated successfully."), "success");
          onClose();
        } else {
          setAutoSaveStatus("saved");
          if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
          statusTimerRef.current = setTimeout(() => setAutoSaveStatus("idle"), 3000);
        }
        return true;
      } catch (err: any) {
        console.error("Save failed:", err);
        if (isManual) {
          toast(appUiText("Save Failed"), err.message || appUiText("Could not update hiring information."), "error");
        } else {
          setAutoSaveStatus("error");
        }
        return false;
      } finally {
        if (isManual) setSaving(false);
      }
    },
    [isDirtyRef, onClose]
  );

  useEffect(() => {
    if (!isOpen || !autoSaveEnabled) return;
    if (!isDirtyRef.current) return;

    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      saveHiringInfo(false);
    }, 1500);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [formData, autoSaveEnabled, isOpen, isDirtyRef, saveHiringInfo]);

  const handleTabChange = async (targetTab: HiringStepId) => {
    if (autoSaveEnabled && isDirtyRef.current) {
      await saveHiringInfo(false);
    }
    setActiveTab(targetTab);
  };

  const goToNextStep = async () => {
    if (currentStepIndex < HIRING_STEPS.length - 1) {
      if (autoSaveEnabled && isDirtyRef.current) {
        await saveHiringInfo(false);
      }
      setActiveTab(HIRING_STEPS[currentStepIndex + 1].id);
    }
  };

  const goToPrevStep = async () => {
    if (currentStepIndex > 0) {
      if (autoSaveEnabled && isDirtyRef.current) {
        await saveHiringInfo(false);
      }
      setActiveTab(HIRING_STEPS[currentStepIndex - 1].id);
    }
  };

  const handleSave = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    await saveHiringInfo(true);
  };

  const handleCloseModal = async () => {
    if (isDirtyRef.current) {
      await saveHiringInfo(false);
    }
    onClose();
  };

  const toggleAutoSave = () => {
    const nextState = !autoSaveEnabled;
    setAutoSaveEnabled(nextState);
    if (nextState && isDirtyRef.current) saveHiringInfo(false);
  };

  return {
    activeTab,
    currentStepIndex,
    saving,
    autoSaveEnabled,
    autoSaveStatus,
    lastSavedAt,
    saveHiringInfo,
    handleTabChange,
    goToNextStep,
    goToPrevStep,
    handleSave,
    handleCloseModal,
    toggleAutoSave,
  };
}
