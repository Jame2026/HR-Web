import { memo, useState } from "react";
import type { Task } from "../../types";
import { STATUS_CONFIG } from "../../constants";
import { TaskCard } from "./TaskCard";

interface TaskKanbanColumnProps {
  status: Task["status"];
  tasks: Task[];
  onSelect: (t: Task) => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onStatusChange: (task: Task, newStatus: Task["status"]) => void;
  onCheckInOut?: (task: Task, mode: "check_in" | "check_out") => void;
  onQuickCreate?: (status: Task["status"]) => void;
}

export const TaskKanbanColumn = memo(function TaskKanbanColumn({
  status,
  tasks,
  onSelect,
  onEdit,
  onDelete,
  onStatusChange,
  onCheckInOut,
  onQuickCreate,
}: TaskKanbanColumnProps) {
  const [isOver, setIsOver] = useState(false);
  const cfg = STATUS_CONFIG[status];

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsOver(true);
  };

  const handleDragLeave = () => {
    setIsOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsOver(false);
    const taskId = e.dataTransfer.getData("text/plain");
    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) {
      onStatusChange({ id: taskId } as Task, status);
    } else {
      onStatusChange(task, status);
    }
  };

  const dotColor =
    status === "todo"
      ? "bg-slate-400"
      : status === "in_progress"
      ? "bg-sky-500"
      : status === "blocked"
      ? "bg-rose-500"
      : "bg-emerald-500";

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col bg-slate-50/60 rounded-2xl border ${
        isOver ? "border-[#253C7D] ring-2 ring-[#253C7D]/20 bg-blue-50/30" : "border-slate-200/80"
      } p-2.5 sm:p-3 min-h-[450px] shadow-2xs transition-all`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between mb-2 px-1 pt-0.5">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${dotColor}`} />
          <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-800">{cfg.label}</h3>
          <span className="text-[11px] font-bold text-slate-400">
            {tasks.length}
          </span>
        </div>

        {onQuickCreate && (
          <button
            onClick={() => onQuickCreate(status)}
            className="w-5 h-5 rounded-md hover:bg-slate-200/60 flex items-center justify-center text-slate-400 hover:text-slate-700 transition-colors cursor-pointer text-xs font-bold"
            title={`Add task to ${cfg.label}`}
          >
            <i className="ri-add-line" />
          </button>
        )}
      </div>

      {/* Cards list */}
      <div className="flex-1 space-y-2 overflow-y-auto max-h-[calc(100vh-320px)] pr-0.5">
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onSelect={onSelect}
            onEdit={onEdit}
            onDelete={onDelete}
            onCheckInOut={onCheckInOut}
          />
        ))}

        {tasks.length === 0 && (
          <div className="h-32 border border-dashed border-slate-200/90 rounded-xl flex flex-col items-center justify-center text-center p-3">
            <i className="ri-inbox-line text-xl text-slate-300 mb-1" />
            <p className="text-[11px] font-bold text-slate-400">No tasks in {cfg.label}</p>
            {onQuickCreate && (
              <button
                onClick={() => onQuickCreate(status)}
                className="mt-1.5 text-[11px] font-bold text-[#253C7D] hover:underline cursor-pointer"
              >
                + Create one
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

