import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useMemo } from "react";
import type { Course, Enrollment } from "../../types";
import { buildCalendarEvents } from "./calendar/buildCalendarEvents";
import { CalendarStatsCards } from "./calendar/CalendarStatsCards";
import { CalendarDayModal, type CalendarEvent } from "./calendar/CalendarDayModal";
import { CalendarDayCell } from "./calendar/CalendarDayCell";

interface TrainingCalendarViewProps {
  courses: Course[];
  enrollments: Enrollment[];
  canManage: boolean;
  onSelectCourse: (c: Course) => void;
  onEnroll: (courseId: string, defaultDueDate?: string) => void;
  onNewCourse?: (initialDate?: string) => void;
}

export const TrainingCalendarView = memo(function TrainingCalendarView({
  courses,
  enrollments,
  canManage,
  onSelectCourse,
  onNewCourse,
}: TrainingCalendarViewProps) {
  const $ui = useAppUiText();
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [filterType, setFilterType] = useState<"all" | "due" | "expired" | "completed">("all");
  const [selectedDayEvents, setSelectedDayEvents] = useState<{ date: string; events: CalendarEvent[] } | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const handlePrevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const handleNextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const handleToday = () => setCurrentDate(new Date());

  const allEvents = useMemo(() => buildCalendarEvents(courses, enrollments, todayStr), [courses, enrollments, todayStr]);

  // Filter events based on selected filter pill
  const filteredEvents = useMemo(() => {
    if (filterType === "all") return allEvents;
    if (filterType === "due") return allEvents.filter((e) => e.type === "due" && !e.isOverdue);
    if (filterType === "expired") return allEvents.filter((e) => e.isOverdue);
    if (filterType === "completed") return allEvents.filter((e) => e.type === "completed");
    return allEvents;
  }, [allEvents, filterType]);

  // Generate calendar grid days (including prev/next month buffer days for full 7-col grid)
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthLastDay = new Date(year, month, 0).getDate();

    const days = [];

    // Previous month filler days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = prevMonthLastDay - i;
      const d = new Date(year, month - 1, dayNum);
      const dateStr = d.toISOString().slice(0, 10);
      days.push({
        date: d,
        dateStr,
        dayNum,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        events: filteredEvents.filter((e) => e.date === dateStr),
      });
    }

    // Current month days
    for (let i = 1; i <= lastDayOfMonth; i++) {
      const d = new Date(year, month, i);
      const dateStr = d.toISOString().slice(0, 10);
      days.push({
        date: d,
        dateStr,
        dayNum: i,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        events: filteredEvents.filter((e) => e.date === dateStr),
      });
    }

    // Next month filler days (fill up to complete last week row)
    const remainingCols = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remainingCols; i++) {
      const d = new Date(year, month + 1, i);
      const dateStr = d.toISOString().slice(0, 10);
      days.push({
        date: d,
        dateStr,
        dayNum: i,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        events: filteredEvents.filter((e) => e.date === dateStr),
      });
    }

    return days;
  }, [year, month, todayStr, filteredEvents]);

  // Quick summaries for current month KPI cards
  const scheduledCount = filteredEvents.length;
  const expiredCount = allEvents.filter((e) => e.isOverdue).length;
  const dueSoonCount = allEvents.filter((e) => e.isDueSoon).length;
  const upcomingCompletions = allEvents.filter((e) => e.type === "completed").length;

  const monthLabel = new Date(year, month, 1).toLocaleDateString(getUiLocale("en-US"), {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Overview Stat Cards */}
      <CalendarStatsCards
        filterType={filterType}
        setFilterType={setFilterType}
        scheduledCount={scheduledCount}
        expiredCount={expiredCount}
        dueSoonCount={dueSoonCount}
        upcomingCompletions={upcomingCompletions}
      />

      {/* Calendar Navigation Bar */}
      <div className="bg-white rounded-2xl p-4 border border-border shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-muted p-1 rounded-xl">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 hover:bg-white rounded-lg text-foreground hover:text-foreground transition-all cursor-pointer"
              title={$ui("Previous Month")}
            >
              <i className="ri-arrow-left-s-line text-lg" />
            </button>
            <button
              onClick={handleNextMonth}
              className="p-1.5 hover:bg-white rounded-lg text-foreground hover:text-foreground transition-all cursor-pointer"
              title={$ui("Next Month")}
            >
              <i className="ri-arrow-right-s-line text-lg" />
            </button>
          </div>

          <h2 className="text-lg sm:text-xl font-black text-foreground tracking-tight">
            {$ui(monthLabel)}
          </h2>

          <button
            onClick={handleToday}
            className="px-3 py-1 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >{$ui("Today")}</button>
        </div>

        {/* Event Legend & Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setFilterType("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterType === "all"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "bg-muted text-foreground hover:bg-accent"
            }`}
          >{$ui("All Events")}</button>
          <button
            onClick={() => setFilterType("due")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filterType === "due"
                ? "bg-amber-500 text-white shadow-2xs"
                : "bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />{$ui("Due Dates")}</button>
          <button
            onClick={() => setFilterType("expired")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filterType === "expired"
                ? "bg-rose-600 text-white shadow-2xs"
                : "bg-rose-50 text-rose-800 hover:bg-rose-100"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />{$ui("Expired / Overdue")}</button>
          <button
            onClick={() => setFilterType("completed")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              filterType === "completed"
                ? "bg-emerald-600 text-white shadow-2xs"
                : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />{$ui("Completed")}</button>
        </div>
      </div>

      {/* Monthly Grid */}
      <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 border-b border-border bg-muted text-center text-[11px] font-bold text-muted-foreground uppercase tracking-wider py-2.5">
          <span>{$ui("Sun")}</span>
          <span>{$ui("Mon")}</span>
          <span>{$ui("Tue")}</span>
          <span>{$ui("Wed")}</span>
          <span>{$ui("Thu")}</span>
          <span>{$ui("Fri")}</span>
          <span>{$ui("Sat")}</span>
        </div>

        {/* Days Cells Grid */}
        <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-border">
          {calendarDays.map((day, idx) => (
            <CalendarDayCell
              key={`${day.dateStr}-${idx}`}
              day={day}
              idx={idx}
              canManage={canManage}
              onSelectCourse={onSelectCourse}
              onNewCourse={onNewCourse}
              onOpenMore={(dateStr, events) => setSelectedDayEvents({ date: dateStr, events })}
            />
          ))}
        </div>
      </div>

      {/* Modal for Day Events Popup */}
      <CalendarDayModal
        selectedDayEvents={selectedDayEvents}
        onClose={() => setSelectedDayEvents(null)}
        onSelectCourse={onSelectCourse}
        canManage={canManage}
        onNewCourse={onNewCourse}
      />
    </div>
  );
});
