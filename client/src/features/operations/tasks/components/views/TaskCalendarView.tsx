import { memo, useState, useMemo } from "react";
import type { Task } from "../../types";

interface TaskCalendarViewProps {
  tasks: Task[];
  onSelect: (t: Task) => void;
}

export const TaskCalendarView = memo(function TaskCalendarView({
  tasks,
  onSelect,
}: TaskCalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date(2026, 9, 1)); // Default around Oct 2026 or current
  const [calMode, setCalMode] = useState<"month" | "week" | "day">("month");

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay(); // Sunday = 0

  const days = useMemo(() => {
    const arr = [];
    for (let i = 0; i < firstDayOfWeek; i++) arr.push(null);
    for (let d = 1; d <= daysInMonth; d++) arr.push(d);
    return arr;
  }, [firstDayOfWeek, daysInMonth]);

  const tasksByDate = useMemo(() => {
    const map: Record<string, Task[]> = {};
    tasks.forEach((t) => {
      const dateKey = t.due_date || (t.created_at ? t.created_at.slice(0, 10) : "");
      if (dateKey) {
        if (!map[dateKey]) map[dateKey] = [];
        map[dateKey].push(t);
      }
    });
    return map;
  }, [tasks]);

  const monthLabel = currentDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const getTaskChipStyle = (t: Task) => {
    if (t.status === "done") {
      return "bg-emerald-100 text-emerald-800 border-emerald-200/80 hover:bg-emerald-200";
    }
    if (t.priority === "urgent" || t.priority === "high" || t.status === "blocked") {
      return "bg-rose-100 text-rose-800 border-rose-200/80 hover:bg-rose-200";
    }
    if (t.priority === "medium") {
      return "bg-amber-100 text-amber-800 border-amber-200/80 hover:bg-amber-200";
    }
    return "bg-sky-100 text-sky-800 border-sky-200/80 hover:bg-sky-200";
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-2xs">
      {/* Calendar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5 pb-3 border-b border-slate-100">

        {/* Navigation */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentDate(new Date(year, month - 1, 1))}
            className="w-8 h-8 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
            title="Previous Month"
          >
            <i className="ri-arrow-left-s-line text-lg" />
          </button>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight min-w-[140px] text-center">
            {monthLabel}
          </h3>
          <button
            onClick={() => setCurrentDate(new Date(year, month + 1, 1))}
            className="w-8 h-8 rounded-xl border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
            title="Next Month"
          >
            <i className="ri-arrow-right-s-line text-lg" />
          </button>
        </div>

        {/* View toggle (Month / Week / Day) */}
        <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/70 w-fit">
          {(["month", "week", "day"] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setCalMode(mode)}
              className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                calMode === mode
                  ? "bg-white text-[#253C7D] shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 text-center font-bold text-[11px] text-slate-400 uppercase tracking-wider mb-2">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Month Days Grid */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {days.map((d, i) => {
          if (d === null) {
            return (
              <div
                key={`empty-${i}`}
                className="min-h-[85px] sm:min-h-[105px] bg-slate-50/40 rounded-2xl border border-dashed border-slate-100"
              />
            );
          }

          const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const dayTasks = tasksByDate[dateStr] || [];
          const isToday = new Date().toISOString().substring(0, 10) === dateStr;

          return (
            <div
              key={dateStr}
              className={`min-h-[85px] sm:min-h-[105px] p-2 rounded-2xl border transition-all flex flex-col justify-between ${
                isToday
                  ? "bg-blue-50/30 border-[#253C7D]/40"
                  : "bg-slate-50/50 border-slate-200/70 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span
                  className={`text-xs font-bold ${
                    isToday
                      ? "w-6 h-6 rounded-full bg-[#253C7D] text-white flex items-center justify-center text-[11px] font-black"
                      : "text-slate-700"
                  }`}
                >
                  {d}
                </span>
                {dayTasks.length > 2 && (
                  <span className="text-[10px] text-slate-400 font-bold">
                    +{dayTasks.length - 2}
                  </span>
                )}
              </div>

              {/* Day Task Chips */}
              <div className="space-y-1 overflow-y-auto max-h-[72px] pr-0.5">
                {dayTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => onSelect(t)}
                    className={`text-[10px] sm:text-[11px] px-2 py-1 rounded-lg border truncate font-bold cursor-pointer transition-transform active:scale-95 shadow-2xs ${getTaskChipStyle(t)}`}
                    title={t.title}
                  >
                    {t.title}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
