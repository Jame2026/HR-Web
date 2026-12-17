import type { AuditLog, ExportFormat } from "./types";
import { formatAuditTimestamp } from "./constants";
import { openPrintWindow, escapeHtml } from "@/lib/printWindow";
import { utils, downloadXlsx } from "@/lib/xlsx";

export const getExportCols = () => [
  "Timestamp",
  "Business Unit",
  "Scope",
  "Module",
  "Action",
  "Entity Type",
  "Actor",
  "Role",
  "Description",
  "Old Value",
  "New Value",
  "Reason",
];

export const getExportRows = (logs: AuditLog[]) =>
  logs.map((l) => {
    const isCrossBu = Boolean(l.metadata?.is_cross_bu);
    const primaryBu = (l.metadata?.business_unit as string) || l.branches?.name || "Corporate";
    const targetBu = l.metadata?.target_business_unit as string;
    const scopeLabel = isCrossBu ? `Across-Site BU (${primaryBu} → ${targetBu || "BU"})` : "Local BU";

    return [
      formatAuditTimestamp(l.created_at),
      primaryBu,
      scopeLabel,
      l.module,
      l.action,
      l.entity_type,
      l.actor_name,
      l.actor_role,
      l.description,
      l.metadata?.old_value != null ? String(l.metadata.old_value) : "",
      l.metadata?.new_value != null ? String(l.metadata.new_value) : "",
      l.metadata?.reason ? String(l.metadata.reason) : "",
    ];
  });

export const getExportFilename = () => `audit-log-${new Date().toISOString().substring(0, 10)}`;

export const exportExcel = async (logs: AuditLog[], setExporting: (f: ExportFormat | null) => void) => {
  setExporting("xlsx");
  const wb = utils.book_new();
  utils.book_append_sheet(wb, utils.aoa_to_sheet([getExportCols(), ...getExportRows(logs)]), "Audit Log");
  downloadXlsx(wb, `${getExportFilename()}.xlsx`);
  setTimeout(() => setExporting(null), 800);
};

export const exportPDF = (logs: AuditLog[], setExporting: (f: ExportFormat | null) => void) => {
  setExporting("pdf");
  const cols = getExportCols();
  const rows = getExportRows(logs);
  const tableRows = rows
    .map(
      (r) =>
        `<tr>${r
          .map(
            (v) =>
              `<td style="padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:12px">${escapeHtml(v)}</td>`
          )
          .join("")}</tr>`
    )
    .join("");

  const html = `<!DOCTYPE html><html><head><title>Audit Log</title><style>
    body{font-family:'Aptos', 'Open Sans', Arial,sans-serif;margin:0;padding:24px;color:#111}
    h1{font-size:20px;margin-bottom:4px}p{font-size:12px;color:#666;margin-bottom:20px}
    table{width:100%;border-collapse:collapse}
    th{text-align:left;padding:8px 10px;background:#f5f5f5;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#666}
    td{padding:6px 10px;border-bottom:1px solid #f0f0f0;font-size:12px}
    .footer{margin-top:20px;font-size:10px;color:#999;text-align:right}
    @media print{body{padding:0}}
  </style></head><body>
    <h1>HRM_OPS — Activity Audit Log</h1>
    <p>Generated: ${new Date().toLocaleString("en-US")} · ${rows.length} records</p>
    <table><thead><tr>${cols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
    <tbody>${tableRows}</tbody></table>
    <div class="footer">HRM_OPS HRMS · Confidential</div>
  </body></html>`;

  openPrintWindow(html);
  setTimeout(() => setExporting(null), 800);
};
