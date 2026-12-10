import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useRef, useCallback } from "react";
import { uploadFile } from "@/lib/storage";
import { toast } from "@/components/Toast";
import type { OnboardingRequest, OnboardingDoc, DocForm, HireDocument } from "../types";
import { STAGES } from "../constants";
import { formatDateTimeLocal } from "../onboardingUtils";
import { STAGE_DEFAULT_DUE_DAYS, DOC_TO_TASK } from "@/lib/onboarding";
import { findUnsyncedMatchingHireDocs } from "../utils/hireDocumentUtils";
import { recordTable } from "@/shared/api/recordTable";

interface UseOnboardingDocMutationsProps {
  loadData: () => Promise<void>;
  getDocsForRequestAndStage: (reqId: string, stageKey: string) => OnboardingDoc[];
}

export function useOnboardingDocMutations({
  loadData,
  getDocsForRequestAndStage,
}: UseOnboardingDocMutationsProps) {
  const [showDocModal, setShowDocModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<OnboardingRequest | null>(null);
  const [selectedStage, setSelectedStage] = useState("");
  const [docForm, setDocForm] = useState<DocForm>({ document_name: "", notes: "", due_date: "" });
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const openDocModal = useCallback((req: OnboardingRequest, stage: string) => {
    setSelectedRequest(req);
    setSelectedStage(stage);
    const defaultDue = new Date(
      new Date(req.created_at).getTime() + (STAGE_DEFAULT_DUE_DAYS[stage] ?? 7) * 86400000
    );
    setDocForm({ document_name: "", notes: "", due_date: formatDateTimeLocal(defaultDue) });
    setSelectedFileName(null);
    setEditingDocId(null);
    setShowDocModal(true);
  }, []);

  const openEditDocModal = useCallback((req: OnboardingRequest, doc: OnboardingDoc) => {
    setSelectedRequest(req);
    setSelectedStage(doc.stage);
    setDocForm({
      document_name: doc.document_name,
      notes: doc.notes || "",
      due_date: doc.due_date ? doc.due_date.slice(0, 16) : "",
    });
    setSelectedFileName(doc.file_name);
    setEditingDocId(doc.id);
    setShowDocModal(true);
  }, []);

  const handleDocUpload = useCallback(async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedRequest || !selectedStage || !docForm.document_name.trim()) return;

    setUploading(true);
    const file = fileInputRef.current?.files?.[0];
    let fileUrl: string | null = null;
    let fileName: string | null = null;

    if (file) {
      try {
        fileUrl = await uploadFile("onboarding-documents", `${selectedRequest.id}/${Date.now()}_${file.name}`, file);
        fileName = file.name;
      } catch (err) {
        toast(appUiText("Upload Error"), err instanceof Error ? err.message : appUiText("File upload failed"), "error");
        setUploading(false);
        return;
      }
    }

    const { error } = editingDocId
      ? await recordTable("onboarding_documents")
          .update({
            document_name: docForm.document_name.trim(),
            notes: docForm.notes.trim() || null,
            due_date: docForm.due_date ? new Date(docForm.due_date).toISOString() : null,
            ...(file ? { file_url: fileUrl, file_name: fileName, status: "complete" } : {}),
          })
          .eq("id", editingDocId)
      : await recordTable("onboarding_documents").insert({
          onboarding_request_id: selectedRequest.id,
          employee_id: selectedRequest.employee_id,
          document_name: docForm.document_name.trim(),
          stage: selectedStage,
          status: fileUrl ? "complete" : "pending",
          file_url: fileUrl,
          file_name: fileName,
          notes: docForm.notes.trim() || null,
          due_date: docForm.due_date ? new Date(docForm.due_date).toISOString() : null,
        });

    setUploading(false);
    setShowDocModal(false);

    if (error) {
      toast(appUiText("Error"), editingDocId ? appUiText("Failed to save document") : appUiText("Failed to add checklist item"), "error");
    } else {
      if (!editingDocId && selectedRequest) {
        const stageToCat: Record<string, string> = {
          document: "documents",
          it_setup: "it_setup",
          training: "training",
          complete: "general",
        };
        const taskName = DOC_TO_TASK[docForm.document_name.trim()] || docForm.document_name.trim();
        recordTable("onboarding_checklist_tasks").insert({
          onboarding_request_id: selectedRequest.id,
          task_name: taskName,
          description: docForm.notes.trim() || null,
          category: stageToCat[selectedStage] || "documents",
          priority: "medium",
          completed: false,
          due_date: docForm.due_date ? new Date(docForm.due_date).toISOString().split("T")[0] : null,
        }).then(() => {});
      }

      toast(appUiText("Saved"), editingDocId ? appUiText("Document updated") : appUiText("Document added to checklist"), "success");
      setDocForm({ document_name: "", notes: "", due_date: "" });
      setSelectedFileName(null);
      setEditingDocId(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      loadData();
    }
  }, [selectedRequest, selectedStage, docForm, editingDocId, loadData]);

  const bulkSetStageDeadline = useCallback(async (req: OnboardingRequest, stageKey: string, days: number) => {
    const target = getDocsForRequestAndStage(req.id, stageKey).filter((d) => d.status !== "complete" && !d.due_date);
    if (target.length === 0) {
      toast(appUiText("No Items to Update"), appUiText("Every item in this step is already complete or has a due date."), "info");
      return;
    }
    const due = new Date();
    due.setDate(due.getDate() + days);
    const { error } = await recordTable("onboarding_documents")
      .update({ due_date: due.toISOString() })
      .in("id", target.map((d) => d.id));
    if (error) {
      toast(appUiText("Error"), appUiText("Failed to set deadlines"), "error");
    } else {
      const stageLabel = STAGES.find((s) => s.key === stageKey)?.label || stageKey;
      toast(appUiText("Deadline Set"), appUiText("{{value0}} item{{value1}} in \"{{value2}}\" due {{value3}}", { value0: (target.length), value1: (target.length > 1 ? "s" : ""), value2: (stageLabel), value3: (due.toLocaleDateString()) }), "success");
      loadData();
    }
  }, [getDocsForRequestAndStage, loadData]);

  const syncHireDocuments = useCallback(
    async (req: OnboardingRequest, hireDocs: HireDocument[]) => {
      const stageDocs = getDocsForRequestAndStage(req.id, "document");
      const matches = findUnsyncedMatchingHireDocs(stageDocs, hireDocs);
      if (matches.length === 0) {
        toast(appUiText("Up to Date"), appUiText("No pending requirements matched hiring documents."), "info");
        return;
      }

      let updatedCount = 0;
      for (const { stageDoc, hireDoc } of matches) {
        const { error } = await recordTable("onboarding_documents")
          .update({
            file_url: hireDoc.url,
            file_name: hireDoc.name,
            status: "complete",
            notes: hireDoc.notes || `Collected from Candidate Pre-boarding (${hireDoc.name})`,
          })
          .eq("id", stageDoc.id);

        if (!error) {
          updatedCount++;
          const taskName = DOC_TO_TASK[stageDoc.document_name] || stageDoc.document_name;
          await recordTable("onboarding_checklist_tasks")
            .update({ completed: true, completed_at: new Date().toISOString() })
            .eq("onboarding_request_id", req.id)
            .eq("task_name", taskName)
            .is("deleted_at", null);
        }
      }

      if (updatedCount > 0) {
        toast(appUiText("Documents Synced"), appUiText("Successfully imported {{value0}} document{{value1}} from hiring records.", { value0: (updatedCount), value1: (updatedCount > 1 ? "s" : "") }), "success");
        loadData();
      }
    },
    [getDocsForRequestAndStage, loadData]
  );

  const attachHireDoc = useCallback(
    async (req: OnboardingRequest, doc: OnboardingDoc, hireDoc: HireDocument) => {
      const { error } = await recordTable("onboarding_documents")
        .update({
          file_url: hireDoc.url,
          file_name: hireDoc.name,
          status: "complete",
          notes: hireDoc.notes || `Collected from Candidate Pre-boarding (${hireDoc.name})`,
        })
        .eq("id", doc.id);

      if (error) {
        toast(appUiText("Error"), appUiText("Failed to attach document"), "error");
        return;
      }

      const taskName = DOC_TO_TASK[doc.document_name] || doc.document_name;
      await recordTable("onboarding_checklist_tasks")
        .update({ completed: true, completed_at: new Date().toISOString() })
        .eq("onboarding_request_id", req.id)
        .eq("task_name", taskName)
        .is("deleted_at", null);

      toast(appUiText("Document Attached"), appUiText("Attached \"{{value0}}\" to {{value1}}", { value0: (hireDoc.name), value1: (doc.document_name) }), "success");
      loadData();
    },
    [loadData]
  );

  const addHireDocToChecklist = useCallback(
    async (req: OnboardingRequest, hireDoc: HireDocument, stageKey: string = "document") => {
      const { error } = await recordTable("onboarding_documents").insert({
        onboarding_request_id: req.id,
        employee_id: req.employee_id,
        document_name: hireDoc.name,
        stage: stageKey,
        status: "complete",
        file_url: hireDoc.url,
        file_name: hireDoc.name,
        notes: hireDoc.notes || `Collected from Candidate Pre-boarding (${hireDoc.name})`,
        due_date: new Date(Date.now() + 3 * 86400000).toISOString(),
      });

      if (error) {
        toast(appUiText("Error"), appUiText("Failed to add document to checklist"), "error");
        return;
      }

      const stageToCat: Record<string, string> = {
        document: "documents",
        it_setup: "it_setup",
        training: "training",
        complete: "general",
      };

      await recordTable("onboarding_checklist_tasks").insert({
        onboarding_request_id: req.id,
        task_name: hireDoc.name,
        description: hireDoc.notes || `Requirement added from hiring document: ${hireDoc.name}`,
        category: stageToCat[stageKey] || "documents",
        priority: "medium",
        completed: true,
        completed_at: new Date().toISOString(),
        due_date: new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0],
      });

      toast(appUiText("Added to Checklist"), appUiText("\"{{value0}}\" added to {{value1}} stage as verified.", { value0: (hireDoc.name), value1: (stageKey) }), "success");
      loadData();
    },
    [loadData]
  );

  return {
    showDocModal,
    setShowDocModal,
    selectedRequest,
    selectedStage,
    docForm,
    setDocForm,
    selectedFileName,
    editingDocId,
    uploading,
    isDragOver,
    setIsDragOver,
    fileInputRef,
    openDocModal,
    openEditDocModal,
    handleDocUpload,
    bulkSetStageDeadline,
    syncHireDocuments,
    attachHireDoc,
    addHireDocToChecklist,
  };
}
