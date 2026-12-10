import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { OnboardingRequest, DocForm } from "../../types";
import { STAGES } from "../../constants";

import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface OnboardingDocModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedRequest: OnboardingRequest | null;
  selectedStage: string;
  docForm: DocForm;
  setDocForm: React.Dispatch<React.SetStateAction<DocForm>>;
  selectedFileName: string | null;
  editingDocId: string | null;
  uploading: boolean;
  isDragOver: boolean;
  setIsDragOver: (isOver: boolean) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => Promise<void>;
}

export const OnboardingDocModal = memo(function OnboardingDocModal({
  isOpen,
  onClose,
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
  onSubmit,
}: OnboardingDocModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !selectedRequest) return null;

  const stageLabel = STAGES.find((s) => s.key === selectedStage)?.label || selectedStage;
  const emp = selectedRequest.employees;
  const fullName = emp ? formatKhmerFullName(emp) : "New Hire";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-extrabold text-foreground">
              {editingDocId ? $ui("Edit Checklist Item") : $ui("Add Checklist Item")}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {fullName}{" "}{$ui("&middot;")}{" "}{$ui(stageLabel)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {/* Document / Task Name */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Document / Task Description *")}</label>
            <input
              type="text"
              required
              value={docForm.document_name}
              onChange={(e) => setDocForm({ ...docForm, document_name: e.target.value })}
              placeholder={$ui("e.g., Signed Employment Agreement or ID Scan")}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          {/* Due Date */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Due Date & Time")}</label>
            <input
              type="datetime-local"
              value={docForm.due_date}
              onChange={(e) => setDocForm({ ...docForm, due_date: e.target.value })}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          {/* File Upload Area */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Attachment File (Optional)")}</label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                if (e.dataTransfer.files?.[0] && fileInputRef.current) {
                  const dt = new DataTransfer();
                  dt.items.add(e.dataTransfer.files[0]);
                  fileInputRef.current.files = dt.files;
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
                isDragOver
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-input bg-muted"
              }`}
            >
              <i className="ri-upload-cloud-2-line text-2xl text-muted-foreground mb-1 block" />
              <p className="text-xs font-bold text-foreground">{$ui("Click or drag & drop file here")}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{$ui("PDF, DOCX, PNG, JPG up to 10MB")}</p>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={() => {}}
              />
            </div>
            {selectedFileName && (
              <p className="text-[11px] text-sky-600 font-bold mt-1.5 flex items-center gap-1">
                <i className="ri-file-line" />{$ui("Current:")}{selectedFileName}
              </p>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Instructions or Notes")}</label>
            <textarea
              rows={2}
              value={docForm.notes}
              onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
              placeholder={$ui("Instructions for the new hire or internal team...")}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary resize-none"
            />
          </div>

          {/* Actions */}
          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={uploading}
              className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {uploading ? $ui("Saving...") : editingDocId ? $ui("Save Changes") : $ui("Add to Checklist")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
