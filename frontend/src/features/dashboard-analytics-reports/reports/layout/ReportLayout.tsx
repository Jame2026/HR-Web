/** The one page layout every report uses. A report supplies its filters, cards, columns and rows. */
import { Fragment, useState, type ReactNode } from "react";
import type { ExportKind, ExportValue } from "./exportReport";
import { Link } from "react-router-dom";
import { useUiText as useAppUiText } from "@/hooks/useUiText";

export interface ReportCardValue { label: string; value: ReactNode; tone?: string }
export interface ReportColumn<Row> {
  key: string;
  label: string;
  numeric?: boolean;
  render: (row: Row) => ReactNode;
  /** The plain value printed and written to Excel. */
  value: (row: Row) => ExportValue;
}
export interface ReportTable<Row> {
  columns: readonly ReportColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  sort: string;
  direction: "asc" | "desc";
  onSort: (key: string) => void;
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  /** Extra detail shown under a row when it is expanded. */
  detail?: (row: Row) => ReactNode;
}

export function RateBadge({ value }: Readonly<{ value: number | null }>) {
  if (value == null) return <span>–</span>;
  let tone = "bg-red-50 text-red-700";
  if (value >= 95) tone = "bg-emerald-50 text-emerald-700";
  else if (value >= 85) tone = "bg-amber-50 text-amber-800";
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>{value}%</span>;
}

const control = "h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm disabled:opacity-50";
const button = "h-11 rounded-lg border border-gray-300 bg-white px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

export function FilterField({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return <label className="block min-w-0 flex-1 basis-44 text-sm font-semibold"><span className="mb-1 block">{label}</span>{children}</label>;
}
export const filterControlClass = control;

function DataTable<Row>({ table }: Readonly<{ table: ReportTable<Row> }>) {
  const $ui = useAppUiText();
  const pages = Math.max(1, Math.ceil(table.total / table.pageSize));
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="rounded-xl border border-border bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              {table.columns.map((column) => {
                const active = table.sort === column.key;
                let order: "ascending" | "descending" | "none" = "none";
                if (active) order = table.direction === "asc" ? "ascending" : "descending";
                return (
                  <th key={column.key} scope="col" aria-sort={order} className={`px-4 py-3 font-semibold ${column.numeric ? "text-right" : "text-left"}`}>
                    <button type="button" className="font-semibold" onClick={() => table.onSort(column.key)}>
                      {$ui(column.label)}{active && <span aria-hidden="true">{table.direction === "asc" ? " ↑" : " ↓"}</span>}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => {
              const id = table.rowKey(row);
              return (
                <Fragment key={id}>
                  <tr className="border-t border-border">
                    {table.columns.map((column, index) => (
                      <td key={column.key} className={`px-4 py-3 ${column.numeric ? "text-right tabular-nums" : "text-left"}`}>
                        {table.detail && index === 0 ? (
                          <button type="button" aria-expanded={open === id} className="font-semibold" onClick={() => setOpen(open === id ? null : id)}>
                            <span aria-hidden="true">{open === id ? "▾ " : "▸ "}</span>{column.render(row)}
                          </button>
                        ) : column.render(row)}
                      </td>
                    ))}
                  </tr>
                  {table.detail && open === id && (
                    <tr className="bg-gray-50"><td colSpan={table.columns.length} className="px-4 py-3">{table.detail(row)}</td></tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="flex items-center justify-end gap-3 border-t border-border px-4 py-3 text-sm" aria-label={$ui("Pages")}>
          <button type="button" className={button} disabled={table.page <= 1} onClick={() => table.onPage(table.page - 1)}>{$ui("Previous")}</button>
          <span>{table.page} / {pages}</span>
          <button type="button" className={button} disabled={table.page >= pages} onClick={() => table.onPage(table.page + 1)}>{$ui("Next")}</button>
        </nav>
      )}
    </div>
  );
}

interface ReportLayoutProps<Row> {
  title: string;
  description: string;
  filters: ReactNode;
  onClear: () => void;
  cards: readonly ReportCardValue[];
  table: ReportTable<Row>;
  footnote: string;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  filtered: boolean;
  onExport: (kind: ExportKind) => void;
  exporting: ExportKind | null;
  /** Shown between the cards and the table, such as a view switch. */
  toolbar?: ReactNode;
}

export function ReportLayout<Row>({ title, description, filters, onClear, cards, table, footnote, loading, error, onRetry, filtered, onExport, exporting, toolbar }: Readonly<ReportLayoutProps<Row>>) {
  const $ui = useAppUiText();
  let body: ReactNode;
  if (error) {
    body = (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-800">
        <p>{$ui("The report could not be loaded.")}</p>
        <button type="button" className={`${button} mt-3`} onClick={onRetry}>{$ui("Retry")}</button>
      </div>
    );
  } else if (loading) {
    body = <div role="status" className="rounded-xl border border-border bg-white p-8 text-center text-sm text-muted-foreground">{$ui("Loading report…")}</div>;
  } else if (!table.total) {
    body = (
      <div role="status" className="rounded-xl border border-border bg-white p-8 text-center text-sm text-muted-foreground">
        {$ui(filtered ? "No results match these filters." : "There is no data for this report yet.")}
      </div>
    );
  } else {
    body = <DataTable table={table} />;
  }

  return (
    <div className="space-y-5">
      <Link to="/reports" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
        <span aria-hidden="true">←</span>{$ui("All reports")}
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{$ui(title)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{$ui(description)}</p>
        </div>
        <div className="flex gap-2">
          {([["print", "Print"], ["pdf", "PDF"], ["excel", "Excel"]] as const).map(([kind, label]) => (
            <button key={kind} type="button" className={button} disabled={loading || error || !table.total || exporting !== null}
              onClick={() => onExport(kind)}>{exporting === kind ? $ui("Preparing…") : $ui(label)}</button>
          ))}
        </div>
      </header>
      <section className="flex flex-wrap items-end gap-4 rounded-xl border border-border bg-white p-5" aria-label={$ui("Filters")}>
        {filters}
        <button type="button" className={button} onClick={onClear}>{$ui("Clear")}</button>
      </section>
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label={$ui("Summary")}>
        {cards.slice(0, 4).map((card) => (
          <article key={card.label} className="rounded-xl border border-border bg-white p-5">
            <h2 className="text-sm text-muted-foreground">{$ui(card.label)}</h2>
            <p className={`mt-1 text-3xl font-bold ${card.tone ?? "text-foreground"}`}>{error || loading ? "–" : card.value}</p>
          </article>
        ))}
      </section>
      {toolbar}
      {body}
      <p className="text-sm text-muted-foreground">{$ui(footnote)}</p>
    </div>
  );
}
