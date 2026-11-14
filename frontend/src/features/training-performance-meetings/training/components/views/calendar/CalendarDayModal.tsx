import { getUiLocale } from "@/i18n/locale";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Course, Enrollment } from "../../../types";

export interface CalendarEvent {
  id: string;
  date: string;
  type: "due" | "completed";
  title: string;
  subtitle: string;
  status?: string;
  course?: Course;
  enrollment?: Enrollment;
  isOverdue?: boolean;
  isDueSoon?: boolean;
}

interface CalendarDayModalProps {
  selectedDayEvents: { date: string; events: CalendarEvent[] } | null;
  onClose: () => void;
  onSelectCourse: (c: Course) => void;
  canManage: boolean;
  onNewCourse?: (initialDate?: string) => void;
}

export function CalendarDayModal({
  selectedDayEvents,
  onClose,
  onSelectCourse,
  canManage,
  onNewCourse,
}: CalendarDayModalProps) {
  const $ui = useAppUiText();
  if (!selectedDayEvents) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-2xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-border space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-base font-extrabold text-foreground">{$ui("Training Schedule & Deadlines")}</h3>
            <p className="text-xs text-muted-foreground font-medium">
              {$ui(new Date(selectedDayEvents.date).toLocaleDateString(getUiLocale("en-US"), {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              }))}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-muted-foreground hover:text-foreground rounded-lg hover:bg-accent cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {selectedDayEvents.events.map((ev) => (
            <div
              key={ev.id}
              onClick={() => {
                if (ev.course) {
                  onSelectCourse({
                    ...ev.course,
                    scheduled_date: ev.course.scheduled_date || ev.date,
                  });
                  onClose();
                }
              }}
              className="p-3 rounded-xl border border-border hover:border-primary/30 bg-muted hover:bg-white transition-all cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">{ev.title}</span>
                {ev.type === "due" && (
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                      ev.isOverdue
                        ? "bg-rose-100 text-rose-800"
                        : ev.isDueSoon
                        ? "bg-amber-100 text-amber-800"
                        : "bg-sky-100 text-sky-800"
                    }`}
                  >
                    {ev.isOverdue ? $ui("EXPIRED / OVERDUE") : ev.isDueSoon ? $ui("DUE SOON") : $ui("SCHEDULED")}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{ev.subtitle}</p>
            </div>
          ))}
        </div>

        {canManage && onNewCourse && (
          <div className="pt-3 border-t border-border">
            <button
              type="button"
              onClick={() => {
                const dateToUse = selectedDayEvents.date;
                onClose();
                onNewCourse(dateToUse);
              }}
              className="w-full py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:bg-[#1E293B] transition-colors shadow-2xs cursor-pointer flex items-center justify-center gap-1.5"
            >
              <i className="ri-add-line font-bold text-sm" />{$ui("Schedule Training Course on this Day")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
