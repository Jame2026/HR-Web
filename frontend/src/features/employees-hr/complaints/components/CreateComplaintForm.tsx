import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useEffect } from "react";
import type { ComplaintFormState, ComplaintSuggestion } from "../types";
import { ComplaintInfoFields } from "./ComplaintInfoFields";
import { ComplaintAttachmentSection } from "./ComplaintAttachmentSection";
import { ComplaintFormActions } from "./ComplaintFormActions";

interface CreateComplaintFormProps {
  form: ComplaintFormState;
  setForm: React.Dispatch<React.SetStateAction<ComplaintFormState>>;
  editingRecord: ComplaintSuggestion | null;
  saving: boolean;
  branchId?: string | null;
  branchName?: string | null;
  onBack: () => void;
  onSubmit: (e: React.FormEvent, shouldClose?: boolean) => void;
  onUploadDocument: (file: File, employeeId?: string | null) => Promise<{ url: string; name: string } | null>;
}

export const CreateComplaintForm = memo(function CreateComplaintForm({
  form,
  setForm,
  editingRecord,
  saving,
  branchId,
  branchName,
  onBack,
  onSubmit,
  onUploadDocument,
}: CreateComplaintFormProps) {
  const $ui = useAppUiText();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(e, false);
  };

  const handleSaveAndClose = () => {
    const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
    onSubmit(fakeEvent, true);
  };

  return (
    <div className="change-status-form min-h-screen bg-white dark:bg-background p-3 sm:p-4 lg:p-5 font-display text-xs">
      <div className="flex min-w-0 items-center justify-between gap-4 pt-1 pb-4">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground truncate">
          {editingRecord ? $ui("Edit Complaint/Suggestion") : $ui("Create Complaint/Suggestion")}
        </h1>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 items-center gap-1.5 px-3.5 rounded-lg border border-border bg-card hover:bg-accent text-xs font-medium text-foreground transition-colors cursor-pointer shrink-0"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form onSubmit={handleSubmitForm} className="w-full space-y-4">
        <ComplaintInfoFields
          form={form}
          setForm={setForm}
          branchId={branchId}
          branchName={branchName}
        />

        <ComplaintAttachmentSection
          form={form}
          setForm={setForm}
          onUploadDocument={onUploadDocument}
        />

        <ComplaintFormActions
          saving={saving}
          onDiscard={onBack}
          onSaveAndClose={handleSaveAndClose}
        />
      </form>
    </div>
  );
});
