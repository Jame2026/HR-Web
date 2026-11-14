import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notify";
import type { OnboardingRequest } from "../types";
import { STAGES } from "../constants";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { recordTable } from "@/shared/api/recordTable";
import { activateEmployee, asResult } from "@/shared/api/recordLookups";

interface UseOnboardingStageTransitionsProps {
  actorName: string;
  roleName: string;
  setRequests: React.Dispatch<React.SetStateAction<OnboardingRequest[]>>;
  setExpandedRequest: (id: string | null) => void;
}

export function useOnboardingStageTransitions({
  actorName,
  roleName,
  setRequests,
  setExpandedRequest,
}: UseOnboardingStageTransitionsProps) {
  const handleApprove = useCallback(
    async (req: OnboardingRequest) => {
      const { error } = await recordTable("onboarding_requests").update({ status: "approved" }).eq("id", req.id);
      if (error) {
        toast(appUiText("Approval Failed"), appUiText("Could not approve onboarding request"), "error");
      } else {
        setRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, status: "approved" } : r)));
        setExpandedRequest(req.id);
        const empName = formatKhmerFullName(req.employees);
        toast(appUiText("Onboarding Approved"), appUiText("{{value0}} approved! Step 1 (Document Collection) is now unlocked.", { value0: (empName) }), "success");
        logActivity({
          module: "onboarding",
          action: "approved",
          entityType: "onboarding_request",
          entityId: req.id,
          actorName,
          actorRole: roleName,
          description: `Onboarding approved for ${empName}`,
        });
        notify({
          source: "onboarding",
          type: "success",
          title: "Onboarding approved",
          message: `${empName}'s onboarding request was approved.`,
          entityId: req.id,
        });
      }
    },
    [setRequests, setExpandedRequest, actorName, roleName]
  );

  const advanceStage = useCallback(
    async (req: OnboardingRequest) => {
      const currentIndex = STAGES.findIndex((s) => s.key === req.stage);
      const nextStage = STAGES[currentIndex + 1]?.key || "complete";
      const { error } = await recordTable("onboarding_requests").update({ stage: nextStage }).eq("id", req.id);
      if (error) {
        toast(appUiText("Failed"), appUiText("Failed to advance stage"), "error");
      } else {
        setRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, stage: nextStage } : r)));
        const targetLabel = STAGES.find((s) => s.key === nextStage)?.label || "Complete";
        toast(appUiText("Stage Advanced"), appUiText("Moved to {{value0}}", { value0: (targetLabel) }), "success");
      }
    },
    [setRequests]
  );

  const regressStage = useCallback(
    async (req: OnboardingRequest) => {
      const currentIndex = STAGES.findIndex((s) => s.key === req.stage);
      if (currentIndex <= 0) return;
      const prevStage = STAGES[currentIndex - 1].key;
      const nextStatus = req.status === "completed" ? "approved" : req.status;
      const { error } = await recordTable("onboarding_requests")
        .update({ stage: prevStage, status: nextStatus })
        .eq("id", req.id);
      if (error) {
        toast(appUiText("Failed"), appUiText("Failed to revert stage"), "error");
      } else {
        setRequests((prev) =>
          prev.map((r) => (r.id === req.id ? { ...r, stage: prevStage, status: nextStatus } : r))
        );
        const targetLabel = STAGES[currentIndex - 1].label;
        toast(appUiText("Stage Reverted"), appUiText("Moved back to {{value0}}", { value0: (targetLabel) }), "success");
      }
    },
    [setRequests]
  );

  const completeOnboarding = useCallback(
    async (req: OnboardingRequest) => {
      const { error } = await recordTable("onboarding_requests")
        .update({ status: "completed", stage: "complete" })
        .eq("id", req.id);

      if (error) {
        toast(appUiText("Error"), appUiText("Failed to complete onboarding"), "error");
      } else {
        await asResult(activateEmployee(req.employee_id));
        setRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, status: "completed", stage: "complete" } : r)));
        const empName = formatKhmerFullName(req.employees);
        toast(appUiText("Onboarding Completed"), appUiText("{{value0}} has graduated and status is active!", { value0: (empName) }), "success");
        logActivity({
          module: "onboarding",
          action: "processed",
          entityType: "onboarding_request",
          entityId: req.id,
          actorName,
          actorRole: roleName,
          description: `Onboarding completed for ${empName}`,
        });
        notify({
          source: "onboarding",
          type: "success",
          title: "Onboarding completed",
          message: `${empName} has finished the onboarding process.`,
          entityId: req.id,
        });
      }
    },
    [setRequests, actorName, roleName]
  );

  return {
    handleApprove,
    advanceStage,
    regressStage,
    completeOnboarding,
  };
}
