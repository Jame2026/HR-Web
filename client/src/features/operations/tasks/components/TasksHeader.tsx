import { memo } from "react";

interface TasksHeaderProps {
  onNewOutsideWork: () => void;
  onNewTask: () => void;
}

export const TasksHeader = memo(function TasksHeader({ onNewOutsideWork, onNewTask }: TasksHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">

      <div>
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">
          <span>Workspace</span><i className="ri-arrow-right-s-line text-[10px]" /><span className="text-[#253C7D]">Task Management</span>
        </div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl sm:text-2xl font-black text-[#071b41] tracking-tight">Tasks &amp; Workflows</h1>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#253C7D]/10 text-[#253C7D] border border-[#253C7D]/20">Live Board</span>
        </div>
        <p className="text-xs text-slate-500 mt-0.5">Coordinate assignments, monitor milestone delivery, and track team execution in real-time.</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onNewTask}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-[#253C7D] border border-slate-200 rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
        >
          <i className="ri-add-line text-sm" /><span>New Task</span>
        </button>
        <button
          onClick={onNewOutsideWork}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#253C7D] hover:bg-[#1E3064] text-white rounded-xl text-xs font-bold shadow-2xs hover:shadow-xs transition-all cursor-pointer whitespace-nowrap active:scale-98"
        >
          <i className="ri-map-pin-2-fill text-sm text-sky-300" /><span>Outside Work / Mission</span>
        </button>
      </div>
    </div>
  );
});