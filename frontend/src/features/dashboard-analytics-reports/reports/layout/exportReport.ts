/** Print, PDF and Excel for every shared-layout report. */
import * as XLSX from "xlsx";
import { escapeHtml } from "@/lib/printWindow";
import { withAppPrintFont } from "@/lib/appPrintFont";

export type ExportValue = string | number | null | { date: string };
export type ExportKind = "print" | "pdf" | "excel";

export interface ExportDocument {
  fileName: string;
  title: string;
  company: string;
  printedBy: string;
  printedOn: string;
  filters: string[];
  labels: string[];
  rows: ExportValue[][];
}

/**
 * The app's writer turns numbers and Date objects into real cells and every string into an inline string,
 * so text starting with =, +, - or @ can never run as a formula.
 */
export function buildSheet(labels: string[], rows: ExportValue[][]) {
  const sheet = XLSX.utils.aoa_to_sheet([
    labels,
    ...rows.map((row) => row.map((value) => (value !== null && typeof value === "object" ? new Date(`${value.date}T00:00:00Z`) : value))),
  ]);
  sheet["!autoFilter"] = true;
  sheet["!freezeRows"] = 1;
  return sheet;
}

const cellText = (value: ExportValue) => {
  if (value === null) return "–";
  return typeof value === "object" ? value.date : String(value);
};

export function printHtml(document: ExportDocument) {
  const orientation = document.labels.length >= 7 ? "landscape" : "portrait";
  const head = document.labels.map((label) => `<th>${escapeHtml(label)}</th>`).join("");
  const body = document.rows
    .map((row) => `<tr>${row.map((value) => `<td${typeof value === "number" ? ' class="n"' : ""}>${escapeHtml(cellText(value))}</td>`).join("")}</tr>`)
    .join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(document.fileName)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanuman:wght@400;700&display=swap">
<style>
  @page { size: A4 ${orientation}; margin: 12mm 10mm 14mm; @bottom-right { content: counter(page) " / " counter(pages); font-size: 9px; } }
  body { font-family: 'Open Sans', Hanuman, sans-serif; color: #0f172a; margin: 0; }
  h1 { font-size: 16px; margin: 4px 0; }
  p { font-size: 10px; color: #475569; margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  th, td { border-bottom: 1px solid #cbd5e1; padding: 4px 6px; font-size: 9.5px; text-align: left; }
  th { background: #f1f5f9; }
  td.n { text-align: right; }
</style></head><body>
<p><strong>${escapeHtml(document.company)}</strong></p>
<h1>${escapeHtml(document.title)}</h1>
<p>${document.filters.map(escapeHtml).join(" · ")}</p>
<p>${escapeHtml(document.printedOn)} · ${escapeHtml(document.printedBy)}</p>
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
</body></html>`;
}

/** A hidden frame avoids pop-up blocking after the rows are fetched. */
function printDocument(html: string, title: string) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  const previousTitle = document.title;
  frame.onload = () => {
    const view = frame.contentWindow;
    if (!view) return;
    // Browsers offer the page title as the PDF file name.
    document.title = title;
    view.onafterprint = () => { document.title = previousTitle; frame.remove(); };
    window.setTimeout(() => { view.focus(); view.print(); }, 400);
  };
  frame.srcdoc = withAppPrintFont(html);
  document.body.append(frame);
}

export function exportReport(kind: ExportKind, report: ExportDocument) {
  if (kind !== "excel") {
    printDocument(printHtml(report), report.fileName);
    return;
  }
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, buildSheet(report.labels, report.rows), report.title.slice(0, 31));
  XLSX.writeFile(book, `${report.fileName}.xlsx`);
}
