import { escapeHtml, openPrintWindow } from "@/lib/printWindow";
import type { ReportView } from "./report";
import type { Company } from "./useCompany";

// Exports use exactly the visible rows. Only aggregate values leave the page.
// Include missing-date exclusions so a saved report retains its data-quality context.
export async function exportExcel(view: ReportView, company: Company, t: (key: string) => string) {
    const { reportXlsx } = await import("./reportXlsx");
    const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const url = URL.createObjectURL(new Blob([reportXlsx(view, company, t) as Uint8Array<ArrayBuffer>], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Turnover-" + view.month + ".xlsx";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Match the page colors so a saved PDF reads like the report on screen.
const printStyles = `
    @page { size: A4 landscape; margin: 10mm }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact }
    body { margin: 0; color: #1e1b2e; font: 10px/1.35 "Open Sans", "Noto Sans Khmer", "Khmer OS", sans-serif }
    header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 12px }
    .company { display: flex; align-items: center; gap: 14px }
    .company img { max-width: 150px; height: 48px; object-fit: contain }
    .company p { margin: 0; font-size: 15px; font-weight: 700 }
    h1 { margin: 2px 0 0; font-size: 13px; font-weight: 600 }
    .period { margin: 0; font-size: 12px; color: #64748b }
    table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums }
    th, td { border: 1px solid #dfe3ea; padding: 8px 4px; text-align: center; overflow-wrap: break-word }
    thead th { background: #f1f3f7; color: #5b6475; font-size: 8.5px; font-weight: 600 }
    tr { break-inside: avoid }
    tr > :first-child { width: 17%; padding-left: 8px; text-align: left; font-weight: 600 }
    .joins td { color: #047857 }
    .exits td { color: #dc2626 }
    .rate > * { font-weight: 700 }
    tr > .total { color: #234a95; font-weight: 700 }
    footer { margin-top: 10px; color: #64748b }
    @media screen { body { max-width: 1120px; margin: 24px auto; padding: 0 16px } }
`;

/** Branch names come from the database. Escape every value before inserting HTML. */
export function reportHtml(view: ReportView, company: Company, t: (key: string) => string) {
    const { month, period, missing, groups, rows } = view;
    const totalClass = (index: number) => (groups[index].id === "total" ? ' class="total"' : "");
    const head = groups.map((group, i) => `<th${totalClass(i)}>${escapeHtml(group.name)}</th>`).join("");
    const body = rows
        .map(({ key, label, cells }) => {
            const values = cells.map((cell, i) => `<td${totalClass(i)}>${escapeHtml(cell.value)}</td>`).join("");
            return `<tr class="${key}"><th>${escapeHtml(label)}</th>${values}</tr>`;
        })
        .join("");
    const note = missing
        ? `<footer>${escapeHtml(t("Excluded inactive employees without a dated exit"))}: ${missing}</footer>`
        : "";

    const logo = company.logo ? `<img src="${escapeHtml(company.logo.png)}" alt="">` : "";

    // Browsers suggest the document title as the PDF file name.
    return `<!doctype html>
        <html>
        <head>
            <meta charset="utf-8">
            <title>Turnover-${escapeHtml(month)}</title>
            <style>${printStyles}</style>
        </head>
        <body>
            <header>
                <div class="company">
                    ${logo}
                    <div><p>${escapeHtml(company.name)}</p><h1>${escapeHtml(t("Turnover Rate"))}</h1></div>
                </div>
                <p class="period">${escapeHtml(period)}</p>
            </header>
            <table>
                <thead><tr><th>${escapeHtml(t("Description"))}</th>${head}</tr></thead>
                <tbody>${body}</tbody>
            </table>
            ${note}
        </body>
        </html>`;
}

export function printReport(view: ReportView, company: Company, t: (key: string) => string) {
    return openPrintWindow(reportHtml(view, company, t));
}
