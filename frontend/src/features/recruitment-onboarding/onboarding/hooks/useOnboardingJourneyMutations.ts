import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { startOnboardingForEmployee, ONBOARDING_DOCUMENT_TEMPLATES } from "@/lib/onboarding";
import type { OnboardingRequest, OnboardingDoc, EmployeeOption } from "../types";
import { useOnboardingStageTransitions } from "./useOnboardingStageTransitions";
import { buildDefaultDocumentInserts, buildDefaultTaskInserts } from "../onboardingUtils";
import { useBranchScope } from "@/context/BranchContext";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { recordTable } from "@/shared/api/recordTable";

interface UseOnboardingJourneyMutationsProps {
  requests: OnboardingRequest[];
  documents: OnboardingDoc[];
  employees: EmployeeOption[];
  actorName: string;
  roleName?: string;
  loadData: () => Promise<void>;
  setRequests: React.Dispatch<React.SetStateAction<OnboardingRequest[]>>;
  setExpandedRequest: (id: string | null) => void;
}

export function useOnboardingJourneyMutations({
  requests,
  documents,
  employees,
  actorName,
  roleName = "Unknown",
  loadData,
  setRequests,
  setExpandedRequest,
}: UseOnboardingJourneyMutationsProps) {
  const { isSuperAdmin, selectedBranchId, setSelectedBranchId } = useBranchScope();
  const [showStartModal, setShowStartModal] = useState(false);
  const [startEmployeeId, setStartEmployeeId] = useState("");
  const [empSearch, setEmpSearch] = useState("");
  const [starting, setStarting] = useState(false);
  const [selectedDocNames, setSelectedDocNames] = useState<string[]>(() => {
    const all: string[] = [];
    Object.values(ONBOARDING_DOCUMENT_TEMPLATES).forEach((list) => all.push(...list));
    return all;
  });

  const transitions = useOnboardingStageTransitions({ actorName, roleName, setRequests, setExpandedRequest });

  const openStartOnboarding = useCallback(() => {
    loadData();
    setStartEmployeeId("");
    setEmpSearch("");
    const all: string[] = [];
    Object.values(ONBOARDING_DOCUMENT_TEMPLATES).forEach((list) => all.push(...list));
    setSelectedDocNames(all);
    setShowStartModal(true);
  }, [loadData]);

  const handleStartOnboarding = useCallback(
    async (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!startEmployeeId) return;

      const existing = requests.find((r) => r.employee_id === startEmployeeId);
      if (existing) {
        toast(appUiText("Already Onboarded"), appUiText("This employee already has an onboarding record ({{value0}}).", { value0: (existing.status === "completed" ? "Completed" : existing.status) }), "error");
        return;
      }

      setStarting(true);
      const { data: dbCheck } = await recordTable("onboarding_requests").select("id, status").eq("employee_id", startEmployeeId).maybeSingle();
      if (dbCheck) {
        setStarting(false);
        toast(appUiText("Already Onboarded"), appUiText("This employee already has an onboarding record in the database."), "error");
        return;
      }

      const { data, error } = await startOnboardingForEmployee(startEmployeeId, actorName, selectedDocNames);
      setStarting(false);
      if (error) {
        toast(appUiText("Error"), appUiText("Failed to start onboarding journey"), "error");
        return;
      }

      const emp = employees.find((x) => x.id === startEmployeeId);
      const empName = formatKhmerFullName(emp);
      toast(appUiText("Journey Started"), appUiText("Onboarding started for {{value0}}", { value0: (empName) }), "success");

      if (emp?.branch_id && selectedBranchId !== "all" && selectedBranchId !== emp.branch_id && isSuperAdmin) {
        setSelectedBranchId(emp.branch_id);
        toast(appUiText("Branch Switched"), appUiText("Switched to {{value0}} to view {{value1}}'s onboarding journey.", { value0: (emp?.branches?.name || "branch"), value1: (empName) }), "info");
      }

      logActivity({
        module: "onboarding",
        action: "created",
        entityType: "onboarding_request",
        entityId: data.id,
        actorName,
        actorRole: roleName,
        description: `Onboarding started for ${empName}`,
      });

      notify({
        source: "onboarding",
        type: "info",
        title: "Onboarding started",
        message: `${empName}'s onboarding journey has begun.`,
        entityId: data.id,
      });

      setStartEmployeeId("");
      setShowStartModal(false);
      setEmpSearch("");
      setExpandedRequest(data.id);
      loadData();
    },
    [startEmployeeId, requests, actorName, roleName, employees, loadData, isSuperAdmin, selectedBranchId, setSelectedBranchId, setExpandedRequest, selectedDocNames]
  );

  const handleDeleteRequest = useCallback(
    async (req: OnboardingRequest) => {
      const empName = formatKhmerFullName(req.employees);
      if (!await confirmAction(appUiText("Are you sure you want to remove the onboarding journey for {{value0}}? This will delete this onboarding request and its documents.", { value0: (empName) }))) return;

      try {
        const now = new Date().toISOString();
        const [{ error }, { error: taskErr }] = await Promise.all([
          recordTable("onboarding_requests").update({ deleted_at: now, deleted_by: actorName }).eq("id", req.id),
          recordTable("onboarding_checklist_tasks").update({ deleted_at: now, deleted_by: actorName }).eq("onboarding_request_id", req.id),
          recordTable("onboarding_documents").update({ deleted_at: now }).eq("onboarding_request_id", req.id),
        ]);

        if (error || taskErr) {
          toast(appUiText("Error"), "Failed to delete onboarding record: " + (error?.message || taskErr?.message), "error");
        } else {
          setRequests((prev) => prev.filter((r) => r.id !== req.id));
          toast(appUiText("Record Deleted"), appUiText("Onboarding record & checklist for {{value0}} moved to Recycle Bin.", { value0: (empName) }), "success");
          logActivity({
            module: "onboarding",
            action: "deleted",
            entityType: "onboarding_request",
            entityId: req.id,
            actorName,
            actorRole: roleName,
            description: `Deleted onboarding journey and checklist for ${empName}`,
          });
          loadData();
        }
      } catch {
        toast(appUiText("Error"), appUiText("Failed to delete onboarding record"), "error");
      }
    },
    [actorName, roleName, loadData, setRequests]
  );

  const handlePopulateDefaultChecklist = useCallback(
    async (req: OnboardingRequest) => {
      const toInsert = buildDefaultDocumentInserts(req, documents);
      if (toInsert.length === 0) {
        toast(appUiText("Up to Date"), appUiText("All standard checklist items are already present"), "info");
        return;
      }

      const { error } = await recordTable("onboarding_documents").insert(toInsert);
      const { data: existingTasks } = await recordTable("onboarding_checklist_tasks").select("id").eq("onboarding_request_id", req.id).is("deleted_at", null);

      if (!existingTasks || existingTasks.length === 0) {
        const initialTasks = buildDefaultTaskInserts(req);
        await recordTable("onboarding_checklist_tasks").insert(initialTasks);
      }

      if (error) {
        toast(appUiText("Error"), appUiText("Failed to populate checklist items"), "error");
      } else {
        toast(appUiText("Checklist Loaded"), appUiText("Added {{value0}} standard checklist items & task assignments", { value0: (toInsert.length) }), "success");
        loadData();
      }
    },
    [documents, loadData]
  );

  return {
    showStartModal,
    setShowStartModal,
    startEmployeeId,
    setStartEmployeeId,
    empSearch,
    setEmpSearch,
    starting,
    openStartOnboarding,
    handleStartOnboarding,
    handleDeleteRequest,
    handlePopulateDefaultChecklist,
    handleApprove: transitions.handleApprove,
    advanceStage: transitions.advanceStage,
    regressStage: transitions.regressStage,
    completeOnboarding: transitions.completeOnboarding,
    selectedDocNames,
    setSelectedDocNames,
  };
}
