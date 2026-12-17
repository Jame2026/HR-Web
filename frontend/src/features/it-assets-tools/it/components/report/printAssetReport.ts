import { withAppPrintFont } from "@/lib/appPrintFont";
import type { ReportDocument, ReportTable } from './assetReportDocument';

const escapeHtml = (value: unknown) =>
    String(value ?? '').replace(/[<>&'"]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&#39;', '"': '&quot;' })[char]!);

const money = (value: number) => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function tableHtml(table: ReportTable, noRecords: string, compact = false) {
    const head = table.columns.map((label) => `<th>${escapeHtml(label)}</th>`).join('');
    const body = table.rows.length
        ? table.rows.map((row) => `<tr>${row.map((value, c) => typeof value === 'number'
            ? `<td class="num">${escapeHtml(table.moneyColumns?.includes(c) ? money(value) : value)}</td>`
            : `<td>${escapeHtml(value)}</td>`).join('')}</tr>`).join('')
        : `<tr><td class="empty" colspan="${table.columns.length}">${escapeHtml(noRecords)}</td></tr>`;
    return `<section class="block${compact ? ' compact' : ''}"><h2>${escapeHtml(table.title)}
        <span>${table.rows.length ? `(${table.rows.length})` : ''}</span></h2>
        <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></section>`;
}

/** The printable Asset Report: logo, business unit, filters, summary cards and every list. */
export function assetReportHtml(doc: ReportDocument, logoUrl: string) {
    const detailOnly = doc.cards.length === 0 && doc.overview.length === 0;
    const cards = doc.cards.map((card) => `<div class="card"><div class="label">${escapeHtml(card.label)}</div>
        <div class="value">${escapeHtml(card.value)}</div>${card.caption ? `<div class="caption">${escapeHtml(card.caption)}</div>` : ''}</div>`).join('');
    const filters = doc.filters.map(([label, value]) => `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join('');
    // The app's web fonts (Aptos with Open Sans fallback, Hanuman for Khmer), so the print matches the screen.
    const fonts = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]')]
        .map((link) => `<link rel="stylesheet" href="${escapeHtml(link.href)}">`).join('');
    return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title>${fonts}<style>
        @page { size: A4 ${detailOnly ? 'portrait' : 'landscape'}; margin: 10mm; }
        :root { --report-navy: #102a43; --report-border: #cbd5e1; }
        * { box-sizing: border-box; }
        body { margin: 0; font-family: 'Aptos', 'Open Sans', Hanuman, Arial, sans-serif; font-size: 10px; color: #172033;
            -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        header { display: flex; align-items: center; gap: 14px; padding-bottom: 10px; border-bottom: 2px solid var(--report-navy); }
        header img { width: 58px; height: 50px; object-fit: contain; }
        header h1 { margin: 0; font-size: 20px; color: var(--report-navy); }
        header .org { margin-top: 2px; font-size: 12px; font-weight: 600; color: var(--report-navy); }
        header .meta { margin-left: auto; text-align: right; color: #64748b; font-size: 9px; line-height: 1.5; }
        .filters { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 10px 0 12px; padding: 8px 10px; background: #f5f7fb; border-radius: 6px; }
        .filters span { color: #64748b; margin-right: 4px; }
        .cards { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 14px; }
        .card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; break-inside: avoid; }
        .card .label { color: #64748b; font-size: 9px; }
        .card .value { margin-top: 3px; font-size: 16px; font-weight: 700; }
        .card .caption { margin-top: 2px; color: #64748b; font-size: 8px; }
        .overview { display: grid; grid-template-columns: 1fr 1fr 0.6fr; gap: 10px; align-items: start; }
        .block { margin-bottom: 14px; }
        .block h2 { margin: 0 0 6px; font-size: 12px; color: var(--report-navy); }
        .block h2 span { color: #64748b; font-weight: 400; font-size: 10px; }
        table { width: 100%; border-collapse: collapse; border: 1px solid var(--report-border); }
        thead { display: table-header-group; }
        th, td { border: 1px solid var(--report-border); }
        th { background: var(--report-navy); color: #fff; font-weight: 600; text-align: left; padding: 5px 6px; font-size: 9px; }
        td { padding: 4px 6px; vertical-align: top; font-size: 9px; }
        tr { break-inside: avoid; }
        tbody tr:nth-child(even) td { background: #fafbfd; }
        td.num { text-align: right; white-space: nowrap; }
        td.empty { text-align: center; color: #64748b; padding: 8px; }
        .details { break-before: ${detailOnly ? 'auto' : 'page'}; ${detailOnly ? 'margin-top:20px;' : ''} }
        .details .block + .block { margin-top: 16px; }
        .details th, .details td { font-size: 8px; padding: 4px; }
    </style></head><body>
        <header>
            <img src="${escapeHtml(logoUrl)}" alt="">
            <div><h1>${escapeHtml(doc.title)}</h1><div class="org">${escapeHtml(doc.organization)}</div></div>
            <div class="meta">${escapeHtml(doc.labels.period)}: ${escapeHtml(doc.period)}<br>${escapeHtml(doc.labels.generated)}: ${escapeHtml(doc.generatedAt)}</div>
        </header>
        ${doc.filters.length ? `<div class="filters">${filters}</div>` : ''}
        ${doc.cards.length ? `<section class="block"><h2>${escapeHtml(doc.labels.summary)}</h2><div class="cards">${cards}</div></section>` : ''}
        ${doc.overview.length ? `<div class="overview">${doc.overview.map((table) => tableHtml(table, doc.labels.noRecords, true)).join('')}</div>` : ''}
        <div class="details">${doc.details.map((table) => tableHtml(table, doc.labels.noRecords)).join('')}</div>
    </body></html>`;
}

/** Prints the report from a hidden frame, so the app's layout and scroll areas cannot clip it. */
export function printAssetReport(doc: ReportDocument, logoUrl: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const frame = document.createElement('iframe');
        frame.title = doc.title;
        frame.setAttribute('aria-hidden', 'true');
        frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
        frame.onload = async () => {
            try {
                const printWindow = frame.contentWindow;
                if (!printWindow) throw new Error('Could not open print preview');
                await printWindow.document.fonts.ready;
                await Promise.all([...printWindow.document.images].map((image) => image.complete
                    ? Promise.resolve() : new Promise<void>((done) => { image.onload = () => done(); image.onerror = () => done(); })));
                printWindow.addEventListener('afterprint', () => frame.remove(), { once: true });
                printWindow.focus();
                printWindow.print();
                resolve();
            } catch (error) {
                frame.remove();
                reject(error);
            }
        };
        frame.onerror = () => { frame.remove(); reject(new Error('Could not open print preview')); };
        frame.srcdoc = withAppPrintFont(assetReportHtml(doc, logoUrl));
        document.body.append(frame);
    });
}
