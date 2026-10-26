import { memo, useState, useRef, useEffect } from "react";
import type { Task } from "../../types";
import { STATUS_CONFIG, PRIORITY_META } from "../../constants";
import { formatMonthDay, isOverdue, initials, getAvatarColor } from "../../taskUtils";

interface TaskTableRowProps {
  task: Task;
  index: number;
  onSelect: (t: Task) => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onStatusChange: (task: Task, newStatus: Task["status"]) => void;
}

export const TaskTableRow = memo(function TaskTableRow({
  task,
  index,
  onSelect,
  onEdit,
  onDelete,
  onStatusChange,
}: TaskTableRowProps) {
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

  const statusCfg = STATUS_CONFIG[task.status];
  const priority = PRIORITY_META[task.priority] || PRIORITY_META.medium;
  const overdue = isOverdue(task);
  const assigneeName = task.employees
    ? `${task.employees.last_name} ${task.employees.first_name}`.trim()
    : "Unassigned";
  const avatarStyle = getAvatarColor(assigneeName);
  const departmentName = task.employees?.department || "HR Department";

  return (
    <tr
      onClick={() => onSelect(task)}
      className="hover:bg-slate-50/70 transition-colors cursor-pointer border-b border-slate-100 text-xs"
    >
      {/* Row Index */}
      <td className="px-3 py-2.5 text-center font-bold text-slate-400">
        {index}
      </td>

      {/* Title */}
      <td className="px-3.5 py-2.5">
        <span className="font-bold text-[#253C7D] hover:underline cursor-pointer">
          {task.title}
        </span>
        {task.is_outside_work && (
          <span className="ml-2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-sky-50 text-sky-700">
            <i className="ri-map-pin-2-fill text-[9px]" /> Outside
          </span>
        )}
      </td>

      {/* Assignee */}
      <td className="px-3.5 py-2.5 whitespace-nowrap">
        <div className="flex items-center gap-2">
          {task.employees?.avatar_url ? (
            <img
              src={task.employees.avatar_url}
              alt={assigneeName}
              className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200"
            />
          ) : (
            <div
              className={`w-5 h-5 rounded-full ${avatarStyle.bg} ${avatarStyle.text} text-[9px] font-extrabold flex items-center justify-center ring-1 ${avatarStyle.ring}`}
            >
              {initials(assigneeName) || "U"}
            </div>
          )}
          <span className="font-semibold text-slate-700">{assigneeName}</span>
        </div>
      </td>

      {/* Department */}
      <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-500 font-medium">
        {departmentName}
      </td>

      {/* Priority */}
      <td className="px-3.5 py-2.5 whitespace-nowrap">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${priority.bg} ${priority.text} border ${priority.border}`}
        >
          {priority.label}
        </span>
      </td>

      {/* Status */}
      <td className="px-3.5 py-2.5 whitespace-nowrap">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${statusCfg.badge}`}
        >
          {statusCfg.label}
        </span>
      </td>

      {/* Due Date */}
      <td className="px-3.5 py-2.5 whitespace-nowrap">
        {task.due_date ? (
          <span
            className={`font-semibold text-[11px] ${
              overdue ? "text-rose-600" : "text-slate-600"
            }`}
          >
            {formatMonthDay(task.due_date)}
          </span>
        ) : (
          <span className="text-slate-400 text-[11px]">—</span>
        )}
      </td>

      {/* Actions */}
      <td className="px-3.5 py-2.5 whitespace-nowrap text-right">

        <div
          className="relative inline-block text-left"
          ref={menuRef}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center transition-colors cursor-pointer"
            title="Options"
          >
            <i className="ri-more-line text-base font-bold" />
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
                <span>Edit</span>
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onStatusChange(task, task.status === "done" ? "todo" : "done");
                }}
                className="w-full px-3 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <i
                  className={
                    task.status === "done"
                      ? "ri-arrow-go-back-line text-slate-400"
                      : "ri-check-line text-emerald-500"
                  }
                />
                <span>{task.status === "done" ? "Mark To Do" : "Mark Done"}</span>
              </button>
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
      </td>
    </tr>
  );
});
