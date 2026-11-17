import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AnnouncementFormState } from "../types";

interface AnnouncementBranchScopePickerProps {
  form: AnnouncementFormState;
  setForm: React.Dispatch<React.SetStateAction<AnnouncementFormState>>;
  isSuperAdmin: boolean;
  userBranchName?: string;
  userBranchId?: string | null;
}

export const AnnouncementBranchScopePicker = memo(function AnnouncementBranchScopePicker({
  form,
  setForm,
  isSuperAdmin,
  userBranchName,
  userBranchId,
}: AnnouncementBranchScopePickerProps) {
  const $ui = useAppUiText();
  return (
    <div className="rounded-2xl border border-border bg-muted p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-foreground">
          <i aria-hidden="true" className="ri-building-line text-primary" />{$ui("Branch Distribution Scope")}
        </span>
        {isSuperAdmin ? (
          <span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold text-blue-800">{$ui("Super Admin Authority")}</span>
        ) : (
          <span className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-800">
            <i aria-hidden="true" className="ri-lock-line text-xs" />{$ui("Branch Locked")}
          </span>
        )}
      </div>

      {isSuperAdmin ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="group" aria-label={$ui("Branch Distribution Scope")}>
          <button
            type="button"
            onClick={() => setForm((prev) => ({ ...prev, branch_id: null }))}
            aria-pressed={form.branch_id === null}
            className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
              form.branch_id === null
                ? "border-primary bg-white shadow-xs ring-2 ring-primary/20"
                : "border-border bg-white/60 text-muted-foreground hover:bg-white"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className={`flex size-4 items-center justify-center rounded-full border ${form.branch_id === null ? "border-primary bg-primary" : "border-input"}`}>
                {form.branch_id === null && <div className="size-1.5 rounded-full bg-white" />}
              </div>
              <span className="text-sm font-semibold text-foreground">{$ui("All Branches (Global)")}</span>
            </div>
            <p className="ml-6 mt-1.5 text-xs text-muted-foreground">{$ui("Visible to all partner branches across the company")}</p>
          </button>

          <button
            type="button"
            onClick={() => setForm((prev) => ({ ...prev, branch_id: userBranchId || null }))}
            aria-pressed={form.branch_id !== null}
            className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
              form.branch_id !== null
                ? "border-primary bg-white shadow-xs ring-2 ring-primary/20"
                : "border-border bg-white/60 text-muted-foreground hover:bg-white"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className={`flex size-4 items-center justify-center rounded-full border ${form.branch_id !== null ? "border-primary bg-primary" : "border-input"}`}>
                {form.branch_id !== null && <div className="size-1.5 rounded-full bg-white" />}
              </div>
              <span className="truncate text-sm font-semibold text-foreground">{userBranchName || $ui("Current Branch")}</span>
            </div>
            <p className="ml-6 mt-1.5 text-xs text-muted-foreground">{$ui("Restricted strictly to users in this branch")}</p>
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-border bg-white p-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-sm font-bold text-primary">
              <i aria-hidden="true" className="ri-community-line" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">{userBranchName || $ui("Your Home Branch")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{$ui("Only users in your branch can view this announcement")}</p>
            </div>
          </div>
          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">{$ui("Branch Isolated")}</span>
        </div>
      )}
    </div>
  );
});
