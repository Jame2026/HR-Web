import { ReportFilters } from "./ReportFilters";
import { useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/shared/components/ui/dialog";
import { cell, excel, metrics, print, type Entry, type Report } from "./report";

const columnColors = "bg-primary text-primary-foreground";
const descriptionColumn = "sm:sticky sm:left-0 px-4 text-left " + columnColors;
const totalColumn = "sticky right-0 z-10 border-l font-semibold " + columnColors;

export default function TurnoverRatePage() {
  const t = useUiText();
  const current = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).slice(0, 7);
  const [month, setMonth] = useState(current);
  const [branch, setBranch] = useState("");
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [details, setDetails] = useState<{ title: string; entries: Entry[] }>();

  useEffect(() => {
    let active = true;
    setReport(undefined);
    setError("");
    if (!month || month > current) return;
    api.get<Report>("/hr/turnover-rate?month=" + month)
      .then(data => { if (!active) return;
        setReport(data);
        setBranch(id => data.columns.some(column => column.id === id) ? id : ""); })
      .catch(err => { if (active) setError(err.message || "Unable to load report"); });
    return () => { active = false; };
  }, [month, current, retry]);

  const columns = report?.columns ?? [];
  const selected = columns.filter(c => !branch || branch === c.id);
  const groups = selected.map(c => ({ id: c.id, name: t(c.name), data: [c] }));
  if (selected.length > 1) groups.push({ id: "total", name: t("Total All Staff"), data: selected });
  const rows = metrics.map(([key, label]) => ({ key, label: t(label), cells: groups.map(g => cell(g.data, key)) }));
  const exits = selected.flatMap(c => c.exits);
  const missing = selected.reduce((sum, c) => sum + c.missing, 0);
  const period = month + "-01 – " + (report?.through ?? "");
  const warning = t("Excluded inactive employees without a dated exit") + " · " + missing;
  const matrix = [
    [t("Turnover Rate") + " · " + period + (missing ? " · " + warning : "")],
    [t("Description"), ...groups.map(g => g.name)],
    ...rows.map(r => [r.label, ...r.cells.map(c => c.value)]),
  ];
  return <section className="min-w-0 space-y-5 p-3 sm:p-4 lg:p-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("Turnover Rate")}</h1>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={!groups.length} onClick={() => {
          if (!print(matrix)) setError(t("Allow pop-ups to print"));
        }}><i className="ri-printer-line" />{t("Print / PDF")}</Button>
        <Button disabled={!groups.length} onClick={() => excel(matrix, month).catch(e => setError(e.message))}>
          <i className="ri-file-excel-2-line" />{t("Export Excel")}
        </Button>
      </div>
    </header>
    <div className="overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-end gap-3 p-4">
            <ReportFilters month={month} current={current} branch={branch} branches={columns}
                onMonth={setMonth} onBranch={setBranch} />
            {report && <span className="ml-auto py-2 text-sm tabular-nums text-muted-foreground">{period}</span>}
        </div>
        {error && <div role="alert" className="flex items-center gap-3 px-4 pb-4 text-destructive">{error}
            <Button variant="outline" onClick={() => setRetry(n => n + 1)}>{t("Retry")}</Button>
        </div>}
        {!!missing && <p className="px-4 pb-3 text-sm text-amber-700 dark:text-amber-400">{warning}</p>}
        {!month || month > current ? <p className="p-4">{t("Select a current or past month")}</p>
            : !report ? !error && <p className="p-4" role="status">{t("Loading...")}</p>
            : !groups.length ? <p className="p-4">{t("No data available")}</p>
            : <div className="overflow-x-auto border-t">
              <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
                <thead><tr className="bg-muted text-muted-foreground">
                  <th className={descriptionColumn + " py-4"}>{t("Description")}</th>
                  {groups.map(g => <th key={g.id} className={"min-w-24 px-4 " + (g.id === "total" ? totalColumn : "")}>{g.name}</th>)}
                </tr></thead>
                <tbody>{rows.map(({ key, label, cells }) => {
                  const rate = key === "rate";
                  const color = key === "joins" ? "text-emerald-700 dark:text-emerald-400" : key === "exits" ? "text-destructive" : "";
                  return <tr key={key} className={"border-t " + (rate ? "bg-primary/10 font-bold text-primary" : color)}>
                    <th scope="row" className={descriptionColumn + " py-3.5 whitespace-normal min-w-40 sm:whitespace-nowrap " +
                      (rate ? "font-bold" : "font-medium")}>{label}</th>
                    {cells.map(({ value, entries }, i) => {
                      const group = groups[i];
                      const title = label + " · " + group.name;
                      return <td key={group.id} className={"px-4 " + (group.id === "total" ? totalColumn : "")}>
                        {entries.length ? <button aria-label={title + " · " + value} className="min-w-7 cursor-pointer py-2 text-right underline decoration-dotted underline-offset-4 hover:decoration-solid"
                          onClick={() => setDetails({ title, entries })}>{value}</button> : value}
                      </td>;
                    })}
                  </tr>;
                })}</tbody>
              </table>
            </div>}
    </div>
    {!!groups.length && (
        <p className="text-sm text-muted-foreground">{t("Turnover Rate")} = <button className="underline underline-offset-4 disabled:no-underline" disabled={!exits.length}
          onClick={() => setDetails({ title: t("Total Exit"), entries: exits })}>{t("Total Exit")} ({exits.length})</button> ÷ {t("Average Headcount")} × 100</p>
    )}
    <Dialog open={!!details} onOpenChange={open => { if (!open) setDetails(undefined); }}>
      <DialogContent>
        <DialogTitle>{details?.title}</DialogTitle>
        <DialogDescription>{period} · {details?.entries.length}</DialogDescription>
        <ul className="max-h-[55vh] divide-y overflow-y-auto text-sm">
          {details?.entries.map((item, i) => <li key={i} className="flex justify-between gap-4 py-3">
            <span className="min-w-0 break-words">
                {item.name || t("Restricted")}
                {item.exitType && <span className="block text-xs text-muted-foreground">{t("Exit Type")} · {item.exitType.replace(/_/g, " ")}</span>}
            </span>
            <time className="shrink-0 text-muted-foreground">{item.date}</time>
          </li>)}
        </ul>
      </DialogContent>
    </Dialog>
  </section>;
}
