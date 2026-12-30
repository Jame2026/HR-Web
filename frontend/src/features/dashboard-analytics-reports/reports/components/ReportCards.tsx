import { Link } from "react-router-dom";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { ReportDefinition } from "../reportCatalog";

function ReportCard({ report }: Readonly<{ report: ReportDefinition }>) {
  const $ui = useAppUiText();
  const body = (
    <>
      <span className="w-12 h-12 shrink-0 flex items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
        <i className="ri-bar-chart-line text-xl" aria-hidden="true" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <span className="min-w-0 break-words text-base font-semibold text-foreground">{$ui(report.title)}</span>
          {!report.ready && (
            <span className="shrink-0 rounded-full border border-gray-300 bg-gray-100 px-3 py-0.5 text-xs font-semibold text-gray-600">
              {$ui("Coming soon")}
            </span>
          )}
        </span>
        <span className="mt-1 block text-[15px] leading-relaxed text-muted-foreground">{$ui(report.description)}</span>
      </span>
    </>
  );
  const card = "flex h-full gap-4 rounded-[12px] border border-border bg-white p-5";

  return report.ready ? (
    <Link
      to={`/reports?module=${report.key}`}
      className={`${card} transition hover:border-indigo-500 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
    >
      {body}
    </Link>
  ) : (
    <div className={card} aria-disabled="true">{body}</div>
  );
}

export function ReportCards({ groups }: Readonly<{ groups: ReadonlyArray<{ name: string; reports: ReportDefinition[] }> }>) {
  const $ui = useAppUiText();
  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">{$ui("Reports & Analytics")}</h1>
        <p className="text-sm text-muted-foreground mt-1">{$ui("Printable and downloadable (PDF, Excel) reports with date and employee filters.")}</p>
      </header>
      {groups.map(({ name, reports }) => (
        <section key={name} className="mb-7" aria-label={$ui(name)}>
          <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-gray-500">{$ui(name)}</h2>
          <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {reports.map((report) => (
              <li key={report.key} className="min-w-0">
                <ReportCard report={report} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
