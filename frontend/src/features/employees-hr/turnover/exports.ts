import { escapeHtml, openPrintWindow } from "@/lib/printWindow";
import type { ReportView } from "./report";

// Both formats use exactly the visible rows. Only aggregate values leave the page.
// Include missing-date exclusions so a saved report retains its data-quality context.
function exportMatrix(view: ReportView, t: (key: string) => string) {
    const { period, missing, groups, rows } = view;
    const warning = missing ? " · " + t("Excluded inactive employees without a dated exit") + " · " + missing : "";
    return [
        [t("Turnover Rate") + " · " + period + warning],
        [t("Description"), ...groups.map((group) => group.name)],
        ...rows.map((row) => [row.label, ...row.cells.map((cell) => cell.value)]),
    ];
}

export async function exportExcel(view: ReportView, t: (key: string) => string) {
    const { month } = view;
    const matrix = exportMatrix(view, t);
    const { utils, writeFile } = await import("@/lib/xlsx");
    const book = utils.book_new();
    const sheet = utils.aoa_to_sheet(matrix);
    sheet["!cols"] = matrix[1].map((name, i) => ({ wch: i ? Math.max(16, String(name).length + 4) : 42 }));
    utils.book_append_sheet(book, sheet, month);
    writeFile(book, "Turnover-" + month + ".xlsx");
}

export function printReport(view: ReportView, t: (key: string) => string) {
    const [[title], ...rows] = exportMatrix(view, t);
    // Branch names come from the database. Escape every value before inserting HTML.
    const heading = escapeHtml(title);
    const table = rows
        .map((row) => {
            const cells = row.map((value) => `<td>${escapeHtml(value)}</td>`).join("");
            return `<tr>${cells}</tr>`;
        })
        .join("");

    return openPrintWindow(`<!doctype html>
        <meta charset="utf-8">
        <title>${heading}</title>
        <style>
            @page { size: landscape }
            table { border-collapse: collapse; width: 100%; font-size: 12px }
            td { border: 1px solid #abbac2; padding: 7px; text-align: right; overflow-wrap: anywhere }
            td:first-child { text-align: left }
            tr:first-child, tr:last-child, td:last-child { font-weight: bold; background: #edf4fa }
        </style>
        <h2>${heading}</h2>
        <table>${table}</table>`);
}
