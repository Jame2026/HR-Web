import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { JdTemplateFormData } from "./useManageJdTemplates";

interface ManageJdTemplateEditorProps {
  isCreatingNew: boolean;
  editForm: JdTemplateFormData;
  setEditForm: React.Dispatch<React.SetStateAction<JdTemplateFormData>>;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => void;
}

export const ManageJdTemplateEditor = memo(function ManageJdTemplateEditor({
  isCreatingNew,
  editForm,
  setEditForm,
  saving,
  onCancel,
  onSubmit,
}: ManageJdTemplateEditorProps) {
  const $ui = useAppUiText();
  return (
    <form onSubmit={onSubmit} className="flex-1 flex flex-col overflow-hidden">
      <div className="px-6 py-3 border-b border-border bg-muted flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-blue-600" />
          <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
            {isCreatingNew ? $ui("Create New JD Template") : $ui("Edit Template: {{value0}}", { value0: (editForm.title) })}
          </h3>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-semibold text-muted-foreground hover:text-foreground"
        >{$ui("Cancel Editing")}</button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Job Position Title *")}</label>
            <input
              type="text"
              required
              value={editForm.title}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              placeholder={$ui("e.g. Senior Talent Acquisition Specialist")}
              className="w-full px-3 py-2 text-xs font-bold text-foreground bg-white border border-input rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Department")}</label>
            <input
              type="text"
              value={editForm.department}
              onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
              placeholder={$ui("e.g. Human Resources")}
              className="w-full px-3 py-2 text-xs font-medium text-foreground bg-white border border-input rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Business Unit / Company")}</label>
            <input
              type="text"
              value={editForm.business_unit}
              onChange={(e) => setEditForm({ ...editForm, business_unit: e.target.value })}
              placeholder={$ui("e.g. OPS SOLUTIONS CO., LTD")}
              className="w-full px-3 py-2 text-xs font-medium text-foreground bg-white border border-input rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Reporting Line")}</label>
            <input
              type="text"
              value={editForm.reporting_line}
              onChange={(e) => setEditForm({ ...editForm, reporting_line: e.target.value })}
              placeholder={$ui("e.g. Reports to: Head of Talent Acquisition")}
              className="w-full px-3 py-2 text-xs font-medium text-foreground bg-white border border-input rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Job Summary / Purpose")}</label>
          <textarea
            rows={3}
            value={editForm.job_summary}
            onChange={(e) => setEditForm({ ...editForm, job_summary: e.target.value })}
            placeholder={$ui("Brief summary of the role's mission and scope...")}
            className="w-full p-3 text-xs text-foreground bg-white border border-input rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Key Responsibilities (One item per line)")}</label>
            <textarea
              rows={5}
              value={editForm.responsibilities}
              onChange={(e) => setEditForm({ ...editForm, responsibilities: e.target.value })}
              placeholder={$ui("• Lead end-to-end recruitment cycle • Partner with hiring managers • Screen and interview top talent")}
              className="w-full p-3 text-xs text-foreground font-mono bg-white border border-input rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Skills & Requirements (One item per line)")}</label>
            <textarea
              rows={5}
              value={editForm.requirements}
              onChange={(e) => setEditForm({ ...editForm, requirements: e.target.value })}
              placeholder={$ui("• 3+ years experience in recruiting • Strong communication skills • Proficient in ATS and job boards")}
              className="w-full p-3 text-xs text-foreground font-mono bg-white border border-input rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-bold text-foreground uppercase tracking-wider block mb-1">{$ui("Qualifications & Education")}</label>
          <textarea
            rows={3}
            value={editForm.qualifications}
            onChange={(e) => setEditForm({ ...editForm, qualifications: e.target.value })}
            placeholder={$ui("• Bachelor's Degree in Human Resources, Business, or related field")}
            className="w-full p-3 text-xs text-foreground font-mono bg-white border border-input rounded-xl focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="px-6 py-3 bg-muted border-t border-border flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl text-foreground hover:bg-slate-200 text-xs font-semibold transition-colors"
        >{$ui("Cancel")}</button>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {saving && <i className="ri-loader-4-line animate-spin" />}
          <span>{isCreatingNew ? $ui("Save to Library") : $ui("Update Template")}</span>
        </button>
      </div>
    </form>
  );
});
