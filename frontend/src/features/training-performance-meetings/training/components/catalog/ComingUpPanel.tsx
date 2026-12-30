import { useUiText } from "@/hooks/useUiText";
import type { Course } from "../../api/types";
import { formatDay, todayIso } from "./dates";
import { catalogStyles } from "./styles";

interface ComingUpPanelProps {
  courses: Course[];
  onOpenSchedule: () => void;
}

const MAX_DEADLINES = 5;

export function ComingUpPanel({ courses, onOpenSchedule }: ComingUpPanelProps) {
  const $ui = useUiText();
  const today = todayIso();
  const upcoming = courses
    .filter((course): course is Course & { finishBy: string } => !course.completed && !!course.finishBy && course.finishBy >= today)
    .sort((a, b) => a.finishBy.localeCompare(b.finishBy))
    .slice(0, MAX_DEADLINES);

  return (
    <aside className="rounded-2xl bg-[#F3F5FA] p-4 dark:bg-slate-900">
      <h2 className={`text-base font-semibold ${catalogStyles.text}`}>{$ui("Coming up")}</h2>
      {upcoming.length === 0 ? (
        <p className={`mt-3 text-sm ${catalogStyles.muted}`}>{$ui("No upcoming deadlines.")}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {upcoming.map((course) => (
            <li key={course.id} className="flex items-center gap-3">
              <time dateTime={course.finishBy} className={`${catalogStyles.card} flex h-12 w-12 shrink-0 flex-col items-center justify-center`}>
                <span className={`text-lg font-bold leading-none ${catalogStyles.text}`}>{formatDay(course.finishBy, { day: "numeric" })}</span>
                <span className={`text-xs ${catalogStyles.muted}`}>{formatDay(course.finishBy, { month: "short" })}</span>
              </time>
              <div className="min-w-0">
                <p className={`truncate text-sm font-semibold ${catalogStyles.text}`}>{course.title}</p>
                <p className={`text-xs ${catalogStyles.muted}`}>{$ui("{{total}} learners still to finish", { total: course.unfinished })}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={onOpenSchedule} className={`${catalogStyles.secondaryButton} mt-4 w-full`}>
        {$ui("Open full schedule")}
      </button>
    </aside>
  );
}
