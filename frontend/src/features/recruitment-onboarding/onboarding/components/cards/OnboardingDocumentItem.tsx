import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo } from "react";
import { toast } from "@/components/Toast";
import type { OnboardingDoc, OnboardingRequest, HireDocument } from "../../types";
import { DOC_TO_TASK } from "@/lib/onboarding";
import { recordTable } from "@/shared/api/recordTable";

interface OnboardingDocumentItemProps {
  doc: OnboardingDoc;
  request: OnboardingRequest;
  isOverdue: boolean;
  onOpenEditDocModal: (req: OnboardingRequest, doc: OnboardingDoc) => void;
  onRefresh: () => void;
  matchingHireDoc?: HireDocument;
  onAttachHireDoc?: (hireDoc: HireDocument) => void;
  isActiveStage?: boolean;
  isCompletedStage?: boolean;
}

export const OnboardingDocumentItem = memo(function OnboardingDocumentItem({
  doc,
  request,
  isOverdue,
  onOpenEditDocModal,
  onRefresh,
  matchingHireDoc,
  onAttachHireDoc,
  isActiveStage = true,
}: OnboardingDocumentItemProps) {
  const $ui = useAppUiText();
  const isDone = doc.status === "complete";
  // Completed items are locked unless the stage is active (user must move back to uncheck).
  // Skipped/pending items (!isDone) can be checked or edited anytime, even after stage or journey is completed!
  const canToggle = isActiveStage || !isDone;
  const canEdit = isActiveStage || !isDone;

  const toggleStatus = async () => {
    if (!canToggle) {
      toast(appUiText("Stage Completed"), appUiText("This requirement is already verified. Click 'Move Back' to make adjustments."), "info");
      return;
    }
    const nextStatus = isDone ? "pending" : "complete";
    const { error } = await recordTable("onboarding_documents")
      .update({ status: nextStatus })
      .eq("id", doc.id);
    if (error) {
      toast(appUiText("Error"), appUiText("Failed to update document status"), "error");
      return;
    }

    const taskName = DOC_TO_TASK[doc.document_name] || doc.document_name;

    if (nextStatus === "complete") {
      // Requirement selected: activate checklist task as pending verification
      const { data: existingTask } = await recordTable("onboarding_checklist_tasks")
        .select("id")
        .eq("onboarding_request_id", request.id)
        .eq("task_name", taskName)
        .maybeSingle();

      if (existingTask) {
        await recordTable("onboarding_checklist_tasks")
          .update({
            deleted_at: null,
            completed: false,
            completed_at: null,
            completed_by: null,
          })
          .eq("id", existingTask.id);
      } else {
        const categoryMap: Record<string, string> = {
          document: "documents",
          it_setup: "it_setup",
          training: "training",
          complete: "general",
        };
        await recordTable("onboarding_checklist_tasks").insert([
          {
            onboarding_request_id: request.id,
            task_name: taskName,
            description: doc.notes || `Requirement selected at Onboarding: ${doc.document_name}`,
            category: categoryMap[doc.stage] || "documents",
            priority: "medium",
            completed: false,
            due_date: doc.due_date ? doc.due_date.split("T")[0] : null,
          },
        ]);
      }
      toast(appUiText("Requirement Selected"), appUiText("Added \"{{value0}}\" to verification checklist", { value0: (doc.document_name) }), "success");
    } else {
      // Requirement unselected: soft delete from checklist tasks so it won't show
      await recordTable("onboarding_checklist_tasks")
        .update({ deleted_at: new Date().toISOString() })
        .eq("onboarding_request_id", request.id)
        .eq("task_name", taskName)
        .is("deleted_at", null);

      toast(appUiText("Requirement Unchecked"), appUiText("Removed \"{{value0}}\" from verification checklist", { value0: (doc.document_name) }), "info");
    }

    onRefresh();
  };

  const handleDelete = async () => {
    if (!await confirmAction(appUiText("Delete checklist item \"{{value0}}\"?", { value0: (doc.document_name) }))) return;
    const { error } = await recordTable("onboarding_documents")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", doc.id);
    if (error) {
      toast(appUiText("Error"), appUiText("Failed to delete item"), "error");
    } else {
      const taskName = DOC_TO_TASK[doc.document_name] || doc.document_name;
      await recordTable("onboarding_checklist_tasks")
        .update({ deleted_at: new Date().toISOString() })
        .eq("onboarding_request_id", request.id)
        .eq("task_name", taskName)
        .is("deleted_at", null);

      toast(appUiText("Deleted"), appUiText("Item removed from checklist"), "success");
      onRefresh();
    }
  };

  return (
    <div
      className={`p-3 rounded-2xl border transition-all text-xs flex items-center justify-between gap-3 ${
        isDone
          ? "bg-emerald-50/40 border-emerald-100"
          : isOverdue
          ? "bg-rose-50/40 border-rose-200"
          : "bg-white border-border hover:bg-accent"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          onClick={canToggle ? toggleStatus : undefined}
          disabled={!canToggle}
          title={
            !canToggle
              ? $ui("This requirement is completed. Click 'Move Back' to edit.")
              : isDone
              ? $ui("Uncheck requirement")
              : !isActiveStage
              ? $ui("Complete skipped requirement")
              : $ui("Check requirement")
          }
          className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all shrink-0 ${
            !canToggle
              ? "bg-emerald-500/70 border-emerald-600 text-white cursor-not-allowed"
              : isDone
              ? "bg-emerald-500 border-emerald-600 text-white shadow-2xs cursor-pointer hover:bg-emerald-600"
              : !isActiveStage
              ? "border-amber-400 hover:border-amber-600 bg-amber-50 hover:bg-amber-100 text-amber-700 cursor-pointer shadow-2xs"
              : "border-input hover:border-primary bg-white cursor-pointer"
          }`}
        >
          {isDone && <i className="ri-check-line text-xs font-black" />}
          {!isDone && !isActiveStage && <i className="ri-add-line text-xs font-black" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className={`font-extrabold truncate ${isDone ? "text-muted-foreground" : "text-foreground"}`}>
              {doc.document_name}
            </p>
            {doc.file_url && (
              <div className="flex items-center gap-1">
                {doc.file_url.startsWith("#") ? (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                    <i className="ri-checkbox-circle-fill text-emerald-600 text-[11px]" />
                    <span>{$ui("Signed Offer Accepted")}</span>
                  </span>
                ) : (
                  <a
                    href={doc.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] font-bold text-sky-600 bg-sky-50 px-1.5 py-0.2 rounded border border-sky-200 flex items-center gap-0.5 hover:underline"
                  >
                    <i className="ri-attachment-line" />
                    <span>{$ui("File attached")}</span>
                  </a>
                )}
                {(doc.notes?.includes("Candidate Pre-boarding") || doc.notes?.includes("hiring") || doc.notes?.includes("recruitment")) && (
                  <span className="text-[9px] font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded border border-indigo-200">{$ui("From Hiring")}</span>
                )}
              </div>
            )}
            {canEdit && !doc.file_url && matchingHireDoc && onAttachHireDoc && (
              <button
                type="button"
                onClick={() => onAttachHireDoc(matchingHireDoc)}
                className="text-[9px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.5 rounded border border-indigo-200 flex items-center gap-1 cursor-pointer transition-colors"
                title={$ui("Attach \"{{value0}}\" from hiring records", { value0: (matchingHireDoc.name) })}
              >
                <i className="ri-attachment-line" />
                <span>{$ui("Attach:")}{" "}{$ui(matchingHireDoc.name.slice(0, 16))}...</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5 flex-wrap">
            {doc.due_date && (
              <span className={`font-semibold ${isOverdue ? "text-rose-600 font-bold" : ""}`}>{$ui("Due:")}{$ui(new Date(doc.due_date).toLocaleDateString())} {isOverdue && $ui("(Overdue)")}
              </span>
            )}
            {doc.notes && <span className="truncate max-w-[200px]">{$ui("&middot;")}{" "}{doc.notes}</span>}
          </div>
        </div>
      </div>

      {canEdit && (
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onOpenEditDocModal(request, doc)}
            className="p-1 text-muted-foreground hover:text-primary rounded hover:bg-accent transition-colors cursor-pointer"
            title={$ui("Edit")}
          >
            <i className="ri-edit-line text-xs" />
          </button>
          {isActiveStage && (
            <button
              onClick={handleDelete}
              className="p-1 text-muted-foreground hover:text-rose-600 rounded hover:bg-rose-50 transition-colors cursor-pointer"
              title={$ui("Delete")}
            >
              <i className="ri-delete-bin-line text-xs" />
            </button>
          )}
        </div>
      )}
    </div>
  );
});
