import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo } from "react";
import type { AnnouncementFormState, ComposerMode } from "../types";
import { AnnouncementBranchScopePicker } from "./AnnouncementBranchScopePicker";
import { AnnouncementCategoryPicker } from "./AnnouncementCategoryPicker";
import { AnnouncementPriorityPicker } from "./AnnouncementPriorityPicker";
import { AnnouncementAudiencePicker } from "./AnnouncementAudiencePicker";
import { AnnouncementContentEditor } from "./AnnouncementContentEditor";
import { AnnouncementCardPreview } from "./AnnouncementCardPreview";

interface AnnouncementComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingId: string | null;
  form: AnnouncementFormState;
  setForm: React.Dispatch<React.SetStateAction<AnnouncementFormState>>;
  submitting: boolean;
  composerMode: ComposerMode;
  setComposerMode: (mode: ComposerMode) => void;
  onSubmit: (e: React.FormEvent) => void;
  isSuperAdmin?: boolean;
  userBranchName?: string;
  userBranchId?: string | null;
}

export const AnnouncementComposerModal = memo(function AnnouncementComposerModal({
  isOpen,
  onClose,
  editingId,
  form,
  setForm,
  submitting,
  composerMode,
  setComposerMode,
  onSubmit,
  isSuperAdmin = false,
  userBranchName = "Main Branch",
  userBranchId = null,
}: AnnouncementComposerModalProps) {
  const $ui = useAppUiText();
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 pb-20 sm:pb-6 bg-slate-950/60 backdrop-blur-xs overflow-y-auto no-scrollbar"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl border border-border overflow-hidden flex flex-col animate-in zoom-in-95 duration-150 max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-border bg-gradient-to-r from-slate-50 via-gray-50/50 to-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl shrink-0 shadow-xs">
              <i className={editingId ? "ri-edit-line" : "ri-megaphone-line"} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-foreground tracking-tight">
                {editingId ? $ui("Edit Company Announcement") : $ui("Create Broadcast Announcement")}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {editingId ? $ui("Update announcement parameters and messaging") : $ui("Broadcast company news, operational updates, and policies")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-muted p-0.5 rounded-xl border border-border">
              <button
                type="button"
                onClick={() => setComposerMode("write")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  composerMode === "write" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <i className="ri-pencil-line" />
                <span>{$ui("Composer")}</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerMode("preview")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  composerMode === "preview" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <i className="ri-eye-line" />
                <span>{$ui("Preview")}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-muted hover:bg-accent text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <i className="ri-close-line text-lg" />
            </button>
          </div>
        </div>

        {/* Modal Form */}
        <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {composerMode === "write" ? (
            <>
              <AnnouncementBranchScopePicker
                form={form}
                setForm={setForm}
                isSuperAdmin={isSuperAdmin}
                userBranchName={userBranchName}
                userBranchId={userBranchId}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <AnnouncementCategoryPicker form={form} setForm={setForm} />
                <AnnouncementPriorityPicker form={form} setForm={setForm} />
              </div>

              <AnnouncementAudiencePicker form={form} setForm={setForm} />

              <AnnouncementContentEditor form={form} setForm={setForm} />
            </>
          ) : (
            <AnnouncementCardPreview form={form} />
          )}

          {/* Form Actions */}
          <div className="pt-4 border-t border-border flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting || !form.title.trim()}
              className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {submitting ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{$ui("Publishing...")}</span>
                </>
              ) : (
                <>
                  <i className="ri-send-plane-fill text-sm" />
                  <span>{editingId ? $ui("Save Changes") : $ui("Broadcast Notice")}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
