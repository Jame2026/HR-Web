import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { TaskForm, StaffMember, OnboardingHire } from "../../types";
import { CATEGORY_META, PRIORITY_META } from "../../constants";
import { getHireName } from "../../checklistUtils";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface AddChecklistTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedHire: OnboardingHire | null;
  taskForm: TaskForm;
  setTaskForm: React.Dispatch<React.SetStateAction<TaskForm>>;
  staff: StaffMember[];
  submitting: boolean;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => Promise<void>;
}

export const AddChecklistTaskModal = memo(function AddChecklistTaskModal({
  isOpen,
  onClose,
  selectedHire,
  taskForm,
  setTaskForm,
  staff,
  submitting,
  onSubmit,
}: AddChecklistTaskModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !selectedHire) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-extrabold text-foreground">{$ui("Add Custom Checklist Task")}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Candidate:")}<span className="text-primary font-bold">{$ui(getHireName(selectedHire))}</span>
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
          {/* Task Name */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Task Title *")}</label>
            <input
              type="text"
              required
              value={taskForm.task_name}
              onChange={(e) => setTaskForm({ ...taskForm, task_name: e.target.value })}
              placeholder={$ui("e.g., Set up staging database credentials")}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          {/* Category & Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Category *")}</label>
              <select
                value={taskForm.category}
                onChange={(e) => setTaskForm({ ...taskForm, category: e.target.value as any })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
              >
                {Object.entries(CATEGORY_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    {$ui(v.label)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Priority *")}</label>
              <select
                value={taskForm.priority}
                onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as any })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
              >
                {Object.entries(PRIORITY_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    {$ui(v.label)}{$ui("Priority")}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Assignee & Due Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Assignee (HR Division)")}</label>
              <input
                type="text"
                list="staff-assignees-add"
                value={taskForm.assigned_to}
                onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })}
                placeholder={$ui("Select HR Division person...")}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
              />
              <datalist id="staff-assignees-add">
                {staff.map((s) => (
                  <option key={s.id} value={`${s.last_name} ${s.first_name}`}>
                    {s.role ? $ui("{{value0}} • HR Division", { value0: (s.role) }) : $ui("HR Division")}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Target Due Date")}</label>
              <DatePickerDMY
                value={taskForm.due_date}
                onChange={(iso) => setTaskForm({ ...taskForm, due_date: iso })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Task Notes / Instructions")}</label>
            <textarea
              rows={2}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              placeholder={$ui("Provide actionable guidance for completing this item...")}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground focus:bg-white focus:outline-none focus:border-primary font-medium resize-none"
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
              disabled={submitting}
              className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {submitting ? $ui("Adding...") : $ui("Add Task to Checklist")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
