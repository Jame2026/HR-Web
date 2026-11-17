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
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 pb-20 backdrop-blur-xs no-scrollbar sm:p-6 sm:pb-6"
      onClick={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="announcement-composer-title"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-border bg-white shadow-2xl animate-in zoom-in-95 duration-150"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 flex-col gap-4 border-b border-border bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-5">
          <div className="flex items-center gap-3.5">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground shadow-sm">
              <i aria-hidden="true" className={editingId ? "ri-edit-line" : "ri-megaphone-line"} />
            </div>
            <div>
              <h2 id="announcement-composer-title" className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                {editingId ? $ui("Edit Company Announcement") : $ui("Create Broadcast Announcement")}
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                {editingId ? $ui("Update announcement parameters and messaging") : $ui("Broadcast company news, operational updates, and policies")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <div className="flex items-center rounded-xl border border-border bg-muted p-1" role="group" aria-label={$ui("Composer mode")}>
              <button
                type="button"
                onClick={() => setComposerMode("write")}
                aria-pressed={composerMode === "write"}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  composerMode === "write" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <i aria-hidden="true" className="ri-pencil-line" />
                <span>{$ui("Composer")}</span>
              </button>
              <button
                type="button"
                onClick={() => setComposerMode("preview")}
                aria-pressed={composerMode === "preview"}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  composerMode === "preview" ? "bg-white text-primary shadow-xs" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <i aria-hidden="true" className="ri-eye-line" />
                <span>{$ui("Preview")}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              aria-label={$ui("Close announcement composer")}
              className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-50"
            >
              <i aria-hidden="true" className="ri-close-line text-lg" />
            </button>
          </div>
        </div>

        <form onSubmit={onSubmit} className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-7">
          {composerMode === "write" ? (
            <>
              <AnnouncementBranchScopePicker
                form={form}
                setForm={setForm}
                isSuperAdmin={isSuperAdmin}
                userBranchName={userBranchName}
                userBranchId={userBranchId}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AnnouncementCategoryPicker form={form} setForm={setForm} />
                <AnnouncementPriorityPicker form={form} setForm={setForm} />
              </div>

              <AnnouncementAudiencePicker form={form} setForm={setForm} />

              <AnnouncementContentEditor form={form} setForm={setForm} />
            </>
          ) : (
            <AnnouncementCardPreview form={form} />
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl bg-muted px-4 py-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-accent cursor-pointer disabled:opacity-50"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting || !form.title.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <span className="size-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>{$ui("Publishing...")}</span>
                </>
              ) : (
                <>
                  <i aria-hidden="true" className="ri-send-plane-fill text-sm" />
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
