import { Link } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import type { Course } from "../../api/types";
import { CATEGORY_STYLES, toCategory } from "./categories";
import { CourseCover } from "./CourseCover";
import { formatDay } from "./dates";
import { catalogStyles } from "./styles";

export function CourseCard({ course }: { course: Course }) {
  const $ui = useUiText();
  const scope = course.branchId ? course.branchName ?? $ui("Branch") : $ui("Company-wide");
  const duration = course.durationHours === null ? null : $ui("{{hours}} h", { hours: course.durationHours });
  let due = $ui("No deadline");
  if (course.completed) due = $ui("Completed");
  else if (course.finishBy) due = $ui("Due {{date}}", { date: formatDay(course.finishBy, { day: "numeric", month: "short" }) });

  return (
    <Link
      to={`/training/${course.id}`}
      className={`${catalogStyles.card} flex flex-col overflow-hidden transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F57DA] focus-visible:ring-offset-2`}
    >
      <CourseCover category={course.category} coverUrl={course.coverUrl} />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className={`line-clamp-2 text-base font-semibold ${catalogStyles.text}`}>{course.title}</h3>
          <p className={`mt-1 text-sm ${catalogStyles.muted}`}>{duration ? `${scope}, ${duration}` : scope}</p>
        </div>
        <div className="mt-auto flex items-center gap-3">
          <div
            role="progressbar"
            aria-label={$ui("Average progress")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={course.progress}
            className="h-2 flex-1 overflow-hidden rounded-full bg-[#F3F5FA] dark:bg-slate-800"
          >
            <div
              className="h-full rounded-full"
              style={{ width: `${course.progress}%`, backgroundColor: CATEGORY_STYLES[toCategory(course.category)].wave }}
            />
          </div>
          <span className={`text-sm font-semibold ${catalogStyles.text}`}>{course.progress}%</span>
        </div>
        <div className={`flex justify-between gap-2 text-sm ${catalogStyles.muted}`}>
          <span>{$ui("{{total}} enrolled", { total: course.enrolled })}</span>
          <span>{due}</span>
        </div>
      </div>
    </Link>
  );
}
