import { memo, useState } from "react";
import type { Task } from "../../types";
import { TaskTableRow } from "./TaskTableRow";

interface TaskTableViewProps {
  tasks: Task[];
  onSelect: (t: Task) => void;
  onEdit: (t: Task) => void;
  onDelete: (t: Task) => void;
  onStatusChange: (task: Task, newStatus: Task["status"]) => void;
}

export const TaskTableView = memo(function TaskTableView({
  tasks,
  onSelect,
  onEdit,
  onDelete,
  onStatusChange,
}: TaskTableViewProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  if (tasks.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200/90 p-12 text-center shadow-2xs">
        <i className="ri-task-line text-4xl text-slate-300 mb-2" />
        <p className="text-sm font-semibold text-slate-700">No tasks match your filter</p>
        <p className="text-xs text-slate-400 mt-1">Try clearing some filters or creating a new task.</p>
      </div>
    );
  }

  const totalPages = Math.ceil(tasks.length / pageSize);
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pageTasks = tasks.slice(startIndex, startIndex + pageSize);
  const endIndex = Math.min(startIndex + pageSize, tasks.length);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
              <th className="px-3 py-2.5 w-10 text-center">#</th>
              <th className="px-3.5 py-2.5 min-w-[180px]">Title</th>
              <th className="px-3.5 py-2.5 min-w-[130px]">Assignee</th>
              <th className="px-3.5 py-2.5 min-w-[120px]">Department</th>
              <th className="px-3.5 py-2.5 min-w-[80px]">Priority</th>
              <th className="px-3.5 py-2.5 min-w-[100px]">Status</th>
              <th className="px-3.5 py-2.5 min-w-[90px]">Due Date</th>
              <th className="px-3.5 py-2.5 text-right w-16">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageTasks.map((task, idx) => (
              <TaskTableRow
                key={task.id}
                index={startIndex + idx + 1}
                task={task}
                onSelect={onSelect}
                onEdit={onEdit}
                onDelete={onDelete}
                onStatusChange={onStatusChange}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 px-4 py-2.5 border-t border-slate-100 text-xs">
        <p className="text-slate-500 font-medium text-[11px]">

          Showing <span className="font-bold text-slate-700">{startIndex + 1}</span> to{" "}
          <span className="font-bold text-slate-700">{endIndex}</span> of{" "}
          <span className="font-bold text-slate-700">{tasks.length}</span> entries
        </p>

        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              title="Previous Page"
            >
              <i className="ri-arrow-left-s-line" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => setCurrentPage(pageNum)}
                className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center transition-all cursor-pointer ${
                  safePage === pageNum
                    ? "bg-[#253C7D] text-white shadow-2xs"
                    : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {pageNum}
              </button>
            ))}

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              title="Next Page"
            >
              <i className="ri-arrow-right-s-line" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
