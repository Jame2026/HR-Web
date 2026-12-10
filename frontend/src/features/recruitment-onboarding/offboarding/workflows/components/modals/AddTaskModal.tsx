import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AddTaskForm } from "../../types";
import { TASK_TYPE_COLORS } from "../../constants";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";

interface AddTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  newTaskForm: AddTaskForm;
  setNewTaskForm: React.Dispatch<React.SetStateAction<AddTaskForm>>;
  submitting: boolean;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => Promise<void>;
}

export const AddTaskModal = memo(function AddTaskModal({
  isOpen,
  onClose,
  newTaskForm,
  setNewTaskForm,
  submitting,
  onSubmit,
}: AddTaskModalProps) {
  const $ui = useAppUiText();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-extrabold text-foreground">{$ui("Add Exit Checklist Item")}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Assign a departmental handover or clearance task")}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          {/* Task Title */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Task Description *")}</label>
            <input
              type="text"
              required
              value={newTaskForm.title}
              onChange={(e) => setNewTaskForm({ ...newTaskForm, title: e.target.value })}
              placeholder={$ui("e.g., Collect corporate building access key")}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
            />
          </div>

          {/* Department Type & Assignee */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Department *")}</label>
              <select
                value={newTaskForm.type}
                onChange={(e) => setNewTaskForm({ ...newTaskForm, type: e.target.value })}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary cursor-pointer"
              >
                {Object.keys(TASK_TYPE_COLORS).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Assigned Team/Person *")}</label>
              <input
                type="text"
                required
                value={newTaskForm.assignee}
                onChange={(e) => setNewTaskForm({ ...newTaskForm, assignee: e.target.value })}
                placeholder={$ui("e.g., IT Security")}
                className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Due Date */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Target Completion Date")}</label>
            <DatePickerDMY
              value={newTaskForm.due_date}
              onChange={(iso) => setNewTaskForm({ ...newTaskForm, due_date: iso })}
              className="w-full px-3 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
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
              {submitting ? $ui("Adding...") : $ui("Add Task")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
