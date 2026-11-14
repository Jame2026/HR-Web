import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notify";
import type { OnboardingHire } from "../types";
import { getHireName } from "../checklistUtils";
import { recordTable } from "@/shared/api/recordTable";
import { activateEmployee, asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";

interface UseChecklistHireMutationsProps {
  selectedHire: OnboardingHire | null;
  completerName: string;
  setSelectedHire: React.Dispatch<React.SetStateAction<OnboardingHire | null>>;
  setHires: React.Dispatch<React.SetStateAction<OnboardingHire[]>>;
  loadData: () => Promise<void>;
}

export function useChecklistHireMutations({
  selectedHire,
  completerName,
  setSelectedHire,
  setHires,
  loadData,
}: UseChecklistHireMutationsProps) {
  const [showExportModal, setShowExportModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [hireAuditLogs, setHireAuditLogs] = useState<any[]>([]);
  const [loadingAuditLogs, setLoadingAuditLogs] = useState(false);

  const handleApproveHire = useCallback(async () => {
    if (!selectedHire) return;
    const { error } = await recordTable("onboarding_requests")
      .update({ status: "approved" })
      .eq("id", selectedHire.id);

    if (error) {
      toast(appUiText("Approval Failed"), appUiText("Could not approve onboarding request"), "error");
    } else {
      setSelectedHire((prev) => (prev ? { ...prev, status: "approved" } : null));
      setHires((prev) => prev.map((h) => (h.id === selectedHire.id ? { ...h, status: "approved" } : h)));
      const hireName = getHireName(selectedHire);
      toast(appUiText("Onboarding Approved"), appUiText("{{value0}} is approved! Step 1 (Document Collection) is now unlocked.", { value0: (hireName) }), "success");
      logActivity({
        module: "onboarding",
        action: "approved",
        entityType: "onboarding_request",
        entityId: selectedHire.id,
        actorName: completerName,
        actorRole: "HR",
        description: `Onboarding approved for ${hireName}`,
      });
      notify({
        source: "onboarding",
        type: "success",
        title: "Onboarding approved",
        message: `${hireName}'s onboarding request was approved.`,
        entityId: selectedHire.id,
      });
      loadData();
    }
  }, [selectedHire, completerName, setSelectedHire, setHires, loadData]);

  const handleAdvanceStage = useCallback(async () => {
    if (!selectedHire) return;
    const stages = ["document", "it_setup", "training", "complete"];
    const currentIndex = stages.indexOf(selectedHire.stage);
    if (currentIndex === -1 || currentIndex >= stages.length - 1) {
      if (selectedHire.stage === "complete" && selectedHire.status !== "completed") {
        const { error } = await recordTable("onboarding_requests")
          .update({ status: "completed", stage: "complete" })
          .eq("id", selectedHire.id);

        if (!error) {
          if (selectedHire.employee_id) {
            await asResult(activateEmployee(selectedHire.employee_id));
          }
          setSelectedHire((prev) => (prev ? { ...prev, status: "completed", stage: "complete" } : null));
          setHires((prev) => prev.map((h) => (h.id === selectedHire.id ? { ...h, status: "completed", stage: "complete" } : h)));
          toast(appUiText("Onboarding Completed"), appUiText("{{value0}} has completed all onboarding stages!", { value0: (getHireName(selectedHire)) }), "success");
          loadData();
        }
      } else {
        toast(appUiText("Info"), appUiText("Already at the final onboarding stage"), "info");
      }
      return;
    }

    const nextStage = stages[currentIndex + 1];

    const { error } = await recordTable("onboarding_requests")
      .update({
        stage: nextStage,
        status: "approved",
      })
      .eq("id", selectedHire.id);

    if (error) {
      toast(appUiText("Error"), appUiText("Failed to advance stage"), "error");
    } else {
      setSelectedHire((prev) => (prev ? { ...prev, stage: nextStage, status: "approved" } : null));
      setHires((prev) => prev.map((h) => (h.id === selectedHire.id ? { ...h, stage: nextStage, status: "approved" } : h)));
      toast(appUiText("Stage Advanced"), appUiText("Moved to {{value0}}", { value0: (nextStage.replace("_", " ").toUpperCase()) }), "success");
      loadData();
    }
  }, [selectedHire, setSelectedHire, setHires, loadData]);

  const loadHireAuditLogs = useCallback(async () => {
    if (!selectedHire) return;
    setShowAuditModal(true);
    setLoadingAuditLogs(true);
    const { data } = await asResult(api.get<any[]>(`/onboarding/requests/${selectedHire.id}/activity`));
    setHireAuditLogs(data || []);
    setLoadingAuditLogs(false);
  }, [selectedHire]);

  return {
    showExportModal,
    setShowExportModal,
    showAuditModal,
    setShowAuditModal,
    hireAuditLogs,
    setHireAuditLogs,
    loadingAuditLogs,
    handleApproveHire,
    handleAdvanceStage,
    loadHireAuditLogs,
  };
}
