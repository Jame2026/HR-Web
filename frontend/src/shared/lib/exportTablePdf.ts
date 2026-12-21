import { escapeHtml, openPrintWindow } from "@/lib/printWindow";

export interface TablePdfOptions {
  title: string;
  subtitle?: string;
  headers: readonly string[];
  rows: ReadonlyArray<ReadonlyArray<unknown>>;
  orientation?: "landscape" | "portrait";
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.toISOString().slice(0, 10) : "—";
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "—";
}

export function exportTablePdf({
  title,
  subtitle,
  headers,
  rows,
  orientation = "landscape",
}: TablePdfOptions): boolean {
  const generated = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Phnom_Penh",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  const thead = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const tbody = rows.length
    ? rows
        .map(
          (row) =>
            `<tr>${headers
              .map((_, i) => `<td>${escapeHtml(formatCellValue(row[i]))}</td>`)
              .join("")}</tr>`,
        )
        .join("")
    : `<tr><td colspan="${Math.max(1, headers.length)}" class="empty">No records found</td></tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4 ${orientation}; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; font-size: 10px; }
  .header { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 12px; }
  h1 { margin: 0; font-size: 16px; line-height: 1.25; }
  .sub { margin: 3px 0 0; color: #475569; font-size: 10px; }
  .meta { text-align: right; color: #475569; font-size: 9px; white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; table-layout: auto; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; vertical-align: top; word-break: break-word; }
  th { background: #f1f5f9; font-weight: 700; font-size: 9px; color: #0f172a; }
  tr:nth-child(even) td { background: #f8fafc; }
  .empty { text-align: center; color: #64748b; padding: 16px; }
  @media print { body { padding: 0; } tr { page-break-inside: avoid; } thead { display: table-header-group; } }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ""}
    </div>
    <div class="meta">Generated: ${escapeHtml(generated)}<br/>Records: ${rows.length}</div>
  </div>
  <table>
    <thead><tr>${thead}</tr></thead>
    <tbody>${tbody}</tbody>
  </table>
</body>
</html>`;

  return openPrintWindow(html);
}
