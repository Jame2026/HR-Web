import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ChecklistTask } from "../../types";
import { CATEGORY_META, PRIORITY_META } from "../../constants";
import { isOverdue } from "../../checklistUtils";

interface TaskDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  viewingTask: ChecklistTask | null;
  onEdit: (task: ChecklistTask) => void;
}

export const TaskDetailsModal = memo(function TaskDetailsModal({
  isOpen,
  onClose,
  viewingTask,
  onEdit,
}: TaskDetailsModalProps) {
  const $ui = useAppUiText();
  if (!isOpen || !viewingTask) return null;

  const catMeta = CATEGORY_META[viewingTask.category] || CATEGORY_META.documents;
  const prioMeta = PRIORITY_META[viewingTask.priority] || PRIORITY_META.medium;
  const overdue = isOverdue(viewingTask);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-lg border ${catMeta.bg} ${catMeta.text} ${catMeta.border}`}>
              {$ui(catMeta.label)}
            </span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 ${prioMeta.bg} ${prioMeta.text}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${prioMeta.dot}`} />
              {$ui(prioMeta.label)}{$ui("Priority")}</span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <h3 className="text-base font-extrabold text-foreground mb-2">{viewingTask.task_name}</h3>

        {viewingTask.description && (
          <p className="text-xs text-foreground bg-muted p-3 rounded-2xl border border-border mb-4 leading-relaxed">
            {viewingTask.description}
          </p>
        )}

        <div className="space-y-2 text-xs border-t border-border pt-3 mb-5">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground font-medium">{$ui("Status:")}</span>
            <span
              className={`font-extrabold ${
                viewingTask.completed
                  ? "text-emerald-600"
                  : overdue
                  ? "text-rose-600 font-black"
                  : "text-amber-600"
              }`}
            >
              {viewingTask.completed ? $ui("Completed") : overdue ? $ui("Overdue") : $ui("Pending")}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground font-medium">{$ui("Assignee:")}</span>
            <span className="font-bold text-foreground">{viewingTask.assigned_to || $ui("Unassigned")}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-muted-foreground font-medium">{$ui("Due Date:")}</span>
            <span className={`font-bold ${overdue ? "text-rose-600" : "text-foreground"}`}>
              {viewingTask.due_date ? new Date(viewingTask.due_date).toLocaleDateString() : $ui("No deadline set")}
            </span>
          </div>

          {viewingTask.completed_by && (
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground font-medium">{$ui("Completed By:")}</span>
              <span className="font-bold text-emerald-700">{viewingTask.completed_by}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => {
              onClose();
              onEdit(viewingTask);
            }}
            className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-xl hover:bg-primary transition-colors cursor-pointer"
          >{$ui("Edit Task")}</button>
        </div>
      </div>
    </div>
  );
});
