import { useUiText } from "@/hooks/useUiText";
import type { CourseDetail } from "../../api/types";
import { catalogStyles } from "../catalog/styles";

export function CourseProgress({ course }: { course: CourseDetail }) {
  const $ui = useUiText();
  const { finished, inProgress, notStarted } = course.breakdown;
  const total = finished + inProgress + notStarted;
  const segments = [
    { label: "Finished", count: finished, color: "bg-[#17693D]" },
    { label: "In progress", count: inProgress, color: "bg-[#2F57DA]" },
    { label: "Not started", count: notStarted, color: "bg-[#C3CADD] dark:bg-slate-600" },
  ];

  return (
    <section className={`space-y-3 p-4 ${catalogStyles.card}`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className={`text-base font-semibold ${catalogStyles.text}`}>{$ui("Average progress")}</h2>
        <span className={`text-2xl font-bold ${catalogStyles.text}`}>{Math.round(course.progress)}%</span>
      </div>
      <div className="flex h-3 overflow-hidden rounded-full bg-[#F3F5FA] dark:bg-slate-800" aria-hidden="true">
        {total > 0 && segments.map(({ label, count, color }) => (
          <div key={label} className={color} style={{ width: `${(count / total) * 100}%` }} />
        ))}
      </div>
      <ul className={`flex flex-wrap gap-x-5 gap-y-1 text-sm ${catalogStyles.muted}`}>
        {segments.map(({ label, count, color }) => (
          <li key={label} className="flex items-center gap-2">
            <span className={`h-3 w-3 rounded-full ${color}`} aria-hidden="true" />
            {$ui(label)}: <strong className={catalogStyles.text}>{count}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}
