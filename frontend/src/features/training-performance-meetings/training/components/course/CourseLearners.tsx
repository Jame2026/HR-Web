import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { LEARNER_PAGE_SIZE } from "../../api/trainingApi";
import type { LearnerFilter, LearnerPage } from "../../api/types";
import { useCourseLearners } from "../../hooks/useCourseDetail";
import { catalogStyles } from "../catalog/styles";

const FILTERS: Array<{ value: LearnerFilter; label: string; count: keyof LearnerPage["counts"] }> = [
  { value: "all", label: "All", count: "all" },
  { value: "not_started", label: "Not started", count: "notStarted" },
  { value: "in_progress", label: "In progress", count: "inProgress" },
  { value: "finished", label: "Finished", count: "finished" },
];

const STATUS = {
  not_started: { label: "Not started", color: "text-[#5A627A] dark:text-slate-400" },
  in_progress: { label: "In progress", color: "text-[#2F57DA] dark:text-blue-300" },
  finished: { label: "Finished", color: "text-[#17693D] dark:text-emerald-400" },
};

interface CourseLearnersProps {
  courseId: string;
  /** Learners of the whole course; the list itself may be limited to what the viewer may see. */
  enrolled: number;
  revision: number;
  canEnroll: boolean;
  actionsReady: boolean;
  onEnroll: () => void;
}

export function CourseLearners({ courseId, enrolled, revision, canEnroll, actionsReady, onEnroll }: CourseLearnersProps) {
  const $ui = useUiText();
  const [filter, setFilter] = useState<LearnerFilter>("all");
  const [page, setPage] = useState(1);
  const { data, counts, loading, error, retry } = useCourseLearners(courseId, filter, page, revision);
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / LEARNER_PAGE_SIZE));
  const cell = "px-3 py-3";

  // The list shrank below the current page.
  if (data && page > pages) setPage(pages);

  if (counts?.all === 0) {
    return (
      <section className={`space-y-3 p-8 text-center ${catalogStyles.card}`}>
        <p className={`text-base font-semibold ${catalogStyles.text}`}>{enrolled === 0 || canEnroll ? $ui("No learners yet") : $ui("No learners to show.")}</p>
        {canEnroll && (
          <button type="button" onClick={onEnroll} disabled={!actionsReady} className={`${catalogStyles.primaryButton} disabled:opacity-50`}>
            <i className="ri-user-add-line" aria-hidden="true" />{$ui("Enroll staff")}
          </button>
        )}
      </section>
    );
  }

  return (
    <section className={`space-y-3 p-4 ${catalogStyles.card}`} aria-busy={loading}>
      <h2 className={`text-base font-semibold ${catalogStyles.text}`}>{$ui("Learners")}</h2>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(({ value, label, count }) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => { setFilter(value); setPage(1); }}
            className={filter === value ? catalogStyles.primaryButton : catalogStyles.secondaryButton}
          >
            {$ui(label)}{counts && <span>({counts[count]})</span>}
          </button>
        ))}
      </div>
      {loading ? (
        <p role="status" className={`py-6 text-center text-sm ${catalogStyles.muted}`}>{$ui("Loading...")}</p>
      ) : error || !data ? (
        <div role="alert" className="space-y-2 py-6 text-center">
          <p className={`text-sm ${catalogStyles.text}`}>{$ui("Could not load learners.")}</p>
          <button type="button" onClick={retry} className={catalogStyles.secondaryButton}>{$ui("Retry")}</button>
        </div>
      ) : data.rows.length === 0 ? (
        <p className={`py-6 text-center text-sm ${catalogStyles.muted}`}>{$ui("No learners match this filter.")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={`w-full text-left text-sm ${catalogStyles.text}`}>
            <thead className={`bg-[#F3F5FA] dark:bg-slate-800 ${catalogStyles.muted}`}>
              <tr>
                {["Learner", "Department", "Progress", "Status"].map((heading) => (
                  <th key={heading} scope="col" className={`${cell} font-semibold`}>{$ui(heading)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.id} className="border-t border-[#E4E7F0] dark:border-slate-800">
                  <td className={cell}>{row.name}</td>
                  <td className={cell}>{row.department || "—"}</td>
                  <td className={cell}>{Math.round(row.progress)}%</td>
                  <td className={`${cell} font-semibold ${STATUS[row.status].color}`}>{$ui(STATUS[row.status].label)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav className="flex items-center justify-end gap-3" aria-label={$ui("Pagination")}>
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className={`${catalogStyles.secondaryButton} disabled:opacity-50`}>{$ui("Previous")}</button>
          <span className={`text-sm ${catalogStyles.muted}`}>{$ui("Page {{value0}} of {{value1}}", { value0: page, value1: pages })}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className={`${catalogStyles.secondaryButton} disabled:opacity-50`}>{$ui("Next")}</button>
        </nav>
      )}
    </section>
  );
}
