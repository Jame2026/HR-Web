import { memo, useState, useRef, useEffect } from "react";
import type { Task } from "../../types";
import { PRIORITY_META } from "../../constants";
import { formatMonthDay, isOverdue, initials, getAvatarColor, extractTaskMetadata } from "../../taskUtils";

interface TaskCardProps {
  task: Task;
  onSelect: (t: Task) => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onCheckInOut?: (task: Task, mode: "check_in" | "check_out") => void;
  isDragDisabled?: boolean;
}

export const TaskCard = memo(function TaskCard({
  task,
  onSelect,
  onEdit,
  onDelete,
  onCheckInOut,
}: TaskCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  const priority = PRIORITY_META[task.priority] || PRIORITY_META.medium;
  const overdue = isOverdue(task);
  const assigneeName = task.employees
    ? `${task.employees.last_name} ${task.employees.first_name}`.trim()
    : "Unassigned";

  const avatarStyle = getAvatarColor(assigneeName);
  const meta = extractTaskMetadata(task.description);
  const totalSubtasks = meta.subtasks.length;
  const completedSubtasks = meta.subtasks.filter((s) => s.completed).length;

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData("text/plain", task.id);
  };

  const isBlocked = task.status === "blocked";
  const departmentName = task.employees?.department || "HR Department";

  // Blocker message to show on card
  const blockerText = meta.blockerNote || (
    isBlocked
      ? task.title.toLowerCase().includes("budget")
        ? "Waiting for Finance approval"
        : task.title.toLowerCase().includes("access") || task.title.toLowerCase().includes("system")
        ? "Pending IT support"
        : "Awaiting resolution"
      : ""
  );

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      onClick={() => onSelect(task)}
      className="bg-white rounded-xl p-3 border border-slate-200/80 shadow-2xs hover:shadow-md hover:border-slate-300 transition-all cursor-grab active:cursor-grabbing group space-y-2 relative"
    >
      {/* Top row: Title and 3-dots Menu */}
      <div className="flex items-start justify-between gap-1.5">
        <h4 className="text-[13px] font-bold text-slate-900 group-hover:text-[#253C7D] transition-colors leading-snug line-clamp-2">
          {task.title}
        </h4>

        {/* 3 dots menu button */}
        <div className="relative shrink-0" ref={menuRef} onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="w-6 h-6 -mr-1 -mt-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
            title="Options"
          >
            <i className="ri-more-line text-sm font-bold" />
          </button>


          {menuOpen && (
            <div className="absolute right-0 top-8 z-30 w-36 bg-white rounded-xl shadow-xl border border-slate-200 py-1 text-xs font-semibold animate-in fade-in duration-100">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onEdit(task);
                }}
                className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <i className="ri-edit-line text-slate-400" />
                <span>Edit Task</span>
              </button>
              {task.is_outside_work && onCheckInOut && (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onCheckInOut(task, task.work_status === "checked_in" ? "check_out" : "check_in");
                  }}
                  className="w-full px-3 py-2 text-left text-indigo-700 hover:bg-indigo-50 flex items-center gap-2 cursor-pointer"
                >
                  <i className="ri-map-pin-line text-indigo-500" />
                  <span>{task.work_status === "checked_in" ? "Check Out" : "Check In"}</span>
                </button>
              )}
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(task);
                }}
                className="w-full px-3 py-2 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer border-t border-slate-100"
              >
                <i className="ri-delete-bin-line text-rose-500" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Subtitle: Department */}
      <div className="-mt-1">
        <p className="text-xs text-slate-500 font-medium">{departmentName}</p>
      </div>

      {/* Blocker status notice */}
      {isBlocked && blockerText && (
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-amber-50/80 border border-amber-200/70 text-[10px] font-medium text-amber-800">
          <i className="ri-time-line text-amber-600 shrink-0 text-xs" />
          <span className="truncate">{blockerText}</span>
        </div>
      )}

      {/* Outside Work badge */}
      {task.is_outside_work && (
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200/60 text-[10px] font-bold text-sky-700">
          <i className="ri-map-pin-2-fill text-sky-500" />
          <span>Outside Work {task.work_status === "checked_in" ? "• Active" : ""}</span>
        </div>
      )}

      {/* Bottom meta row */}
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-xs">

        {/* Left: Priority & Due Date */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Priority Pill */}
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold tracking-tight ${priority.bg} ${priority.text} border ${priority.border}`}
          >
            {priority.label}
          </span>

          {/* Due Date */}
          {task.due_date && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                overdue
                  ? "text-rose-600 font-semibold"
                  : "text-slate-500"
              }`}
            >
              <i className="ri-calendar-line text-xs text-slate-400" />
              <span>{formatMonthDay(task.due_date)}</span>
            </span>
          )}
        </div>

        {/* Right: Subtasks count & Assignee Avatar */}
        <div className="flex items-center gap-2 shrink-0">
          {totalSubtasks > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
              <i className="ri-checkbox-line text-xs text-slate-400" />
              <span>{completedSubtasks}/{totalSubtasks}</span>
            </span>
          )}

          {/* Assignee Avatar */}
          <div title={assigneeName}>
            {task.employees?.avatar_url ? (
              <img
                src={task.employees.avatar_url}
                alt={assigneeName}
                className="w-6 h-6 rounded-full object-cover ring-1 ring-slate-200"
              />
            ) : (
              <div
                className={`w-6 h-6 rounded-full ${avatarStyle.bg} ${avatarStyle.text} text-[10px] font-extrabold flex items-center justify-center ring-1 ${avatarStyle.ring}`}
              >
                {initials(assigneeName) || "U"}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
