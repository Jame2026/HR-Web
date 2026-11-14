import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { CourseFormState, Branch } from "../../types";

interface CourseScopeSelectorProps {
  form: CourseFormState;
  setForm: React.Dispatch<React.SetStateAction<CourseFormState>>;
  branches: Branch[];
  isSuperAdmin: boolean;
  activeBranchName?: string;
}

export const CourseScopeSelector = memo(function CourseScopeSelector({
  form,
  setForm,
  branches,
  isSuperAdmin,
  activeBranchName,
}: CourseScopeSelectorProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-muted border border-border rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between">
        <label className="block font-extrabold text-foreground text-xs sm:text-sm">{$ui("Course Scope & Target Branch")}<span className="text-rose-500">*</span>
        </label>
        <span className="text-[11px] text-muted-foreground font-medium">{$ui("Defines who can discover and enroll in this course")}</span>
      </div>

      {isSuperAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setForm({ ...form, is_admin_course: true, branch_id: "" })}
            className={`p-3.5 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
              form.is_admin_course
                ? "border-primary bg-white text-primary ring-2 ring-primary/20 shadow-xs"
                : "border-border bg-white/70 text-foreground hover:bg-white hover:border-input"
            }`}
          >
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              form.is_admin_course ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}>
              <i className="ri-global-line text-lg" />
            </div>
            <div>
              <div className="font-extrabold text-xs sm:text-sm">{$ui("Company-Wide (Global)")}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{$ui("Visible & open to all branches across company")}</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setForm({ ...form, is_admin_course: false, branch_id: form.branch_id || branches[0]?.id || "" })}
            className={`p-3.5 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
              !form.is_admin_course
                ? "border-primary bg-white text-primary ring-2 ring-primary/20 shadow-xs"
                : "border-border bg-white/70 text-foreground hover:bg-white hover:border-input"
            }`}
          >
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              !form.is_admin_course ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
            }`}>
              <i className="ri-building-line text-lg" />
            </div>
            <div>
              <div className="font-extrabold text-xs sm:text-sm">{$ui("Branch-Specific")}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{$ui("Restricted to employees of a designated branch")}</div>
            </div>
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-3 text-foreground bg-white border border-border p-3 rounded-xl font-medium text-xs">
          <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <i className="ri-building-line text-base" />
          </div>
          <span>{$ui("Branch Course:")}{" "}<strong className="text-foreground font-bold">{activeBranchName || $ui("Your Branch")}</strong></span>
        </div>
      )}

      {isSuperAdmin && !form.is_admin_course && (
        <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
          <label className="font-bold text-foreground text-xs shrink-0">{$ui("Select Target Branch:")}</label>
          <select
            value={form.branch_id}
            onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
            className="w-full px-3.5 py-2 bg-white border border-input rounded-xl text-foreground font-bold text-xs sm:text-sm focus:outline-none focus:border-primary cursor-pointer shadow-2xs"
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                🏢 {b.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
});
