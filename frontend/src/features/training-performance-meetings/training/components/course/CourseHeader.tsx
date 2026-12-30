import { useUiText } from "@/hooks/useUiText";
import type { CourseDetail } from "../../api/types";
import { CourseCover } from "../catalog/CourseCover";
import { toCategory } from "../catalog/categories";
import { catalogStyles } from "../catalog/styles";

interface CourseHeaderProps {
  course: CourseDetail;
  actionsReady: boolean;
  onEdit: () => void;
  onEnroll: () => void;
  onDelete: () => void;
}

export function CourseHeader({ course, actionsReady, onEdit, onEnroll, onDelete }: CourseHeaderProps) {
  const $ui = useUiText();
  const disabled = "disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <header className="space-y-3">
      <CourseCover
        category={course.category}
        coverUrl={course.coverUrl}
        className={`rounded-2xl ${course.coverUrl ? "h-[250px]" : "h-[170px]"}`}
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className={`break-words text-2xl font-bold ${catalogStyles.text}`}>{course.title}</h1>
          <p className={`text-sm ${catalogStyles.muted}`}>
            {$ui(toCategory(course.category))}
            {course.durationHours != null && <> · {$ui("{{value0}} hours", { value0: course.durationHours })}</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {course.canManage && (
            <button type="button" onClick={onEdit} disabled={!actionsReady} className={`${catalogStyles.secondaryButton} ${disabled}`}>
              <i className="ri-pencil-line" aria-hidden="true" />{$ui("Edit course")}
            </button>
          )}
          {course.canEnroll && (
            <button type="button" onClick={onEnroll} disabled={!actionsReady} className={`${catalogStyles.primaryButton} ${disabled}`}>
              <i className="ri-user-add-line" aria-hidden="true" />{$ui("Enroll staff")}
            </button>
          )}
          {course.canManage && (
            <details className="relative">
              <summary className={`${catalogStyles.secondaryButton} list-none [&::-webkit-details-marker]:hidden`} aria-label={$ui("More actions")}>
                <i className="ri-more-2-fill" aria-hidden="true" />
              </summary>
              <div className={`absolute right-0 z-10 mt-1 w-48 p-1 shadow-lg ${catalogStyles.card}`}>
                <button
                  type="button"
                  disabled={!actionsReady}
                  onClick={(event) => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    onDelete();
                  }}
                  className={`flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-slate-800 ${disabled}`}
                >
                  <i className="ri-delete-bin-line" aria-hidden="true" />{$ui("Delete course")}
                </button>
              </div>
            </details>
          )}
        </div>
      </div>
    </header>
  );
}
