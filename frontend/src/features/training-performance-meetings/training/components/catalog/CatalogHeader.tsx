import type { ReactNode } from "react";
import { useUiText } from "@/hooks/useUiText";
import type { CatalogResponse } from "../../api/types";
import type { TrainingTab } from "../../types";
import { catalogStyles } from "./styles";

interface CatalogHeaderProps {
  stats?: CatalogResponse["stats"];
  activeTab: TrainingTab;
  onTabChange: (tab: TrainingTab) => void;
  /** Header buttons (export, enroll, new course). */
  actions?: ReactNode;
}

const VIEWS: Array<{ id: TrainingTab; label: string }> = [
  { id: "courses", label: "Course Catalog" },
  { id: "calendar", label: "Schedule & Deadlines" },
  { id: "enrollments", label: "Learner Enrollments" },
  { id: "certificates", label: "Certifications" },
];

export function CatalogHeader({ stats, activeTab, onTabChange, actions }: CatalogHeaderProps) {
  const $ui = useUiText();
  const numbers = stats && [
    { label: "Active learners", value: stats.activeLearners },
    { label: "Completions", value: stats.completions },
    { label: "Certificates issued", value: stats.certificates },
    { label: "Average progress", value: `${stats.averageProgress}%` },
  ];
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={`text-2xl font-bold ${catalogStyles.text}`}>{$ui("Training & Development")}</h1>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </div>
      {numbers && (
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          {numbers.map((item) => (
            <div key={item.label} className="flex flex-col-reverse">
              <dt className={`text-sm ${catalogStyles.muted}`}>{$ui(item.label)}</dt>
              <dd className={`text-2xl font-bold ${catalogStyles.text}`}>{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <nav aria-label={$ui("Training views")} className="flex gap-1 overflow-x-auto border-t border-[#E4E7F0] pt-2 dark:border-slate-800">
        {VIEWS.map((view) => (
          <button
            key={view.id}
            type="button"
            aria-current={activeTab === view.id ? "page" : undefined}
            onClick={() => onTabChange(view.id)}
            className={`min-h-11 shrink-0 cursor-pointer whitespace-nowrap border-b-2 px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2F57DA] ${
              activeTab === view.id ? "border-[#2F57DA] text-[#2F57DA] dark:text-blue-400" : `border-transparent ${catalogStyles.muted}`
            }`}
          >
            {$ui(view.label)}
          </button>
        ))}
      </nav>
    </header>
  );
}
