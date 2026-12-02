import { createZip, type ZipEntry } from '@/lib/xlsx-zip';
import type { ReportCell, ReportDocument, ReportTable } from './assetReportDocument';

/**
 * Styled Excel workbook for the Asset Report: logo, title, business unit, filters and summary
 * cards on the first sheet, then one sheet per full list. Written here (not with the shared
 * plain writer) because it needs cell styles, merged cells and an embedded logo.
 */

/** Cell style ids: positions in STYLES_XML's cellXfs. */
const S = {
    Default: 0,
    Header: 1,
    Cell: 2,
    Number: 3,
    Money: 4,
    Title: 5,
    Subtitle: 6,
    Section: 7,
    CardLabel: 8,
    CardValue: 9,
    CardCaption: 10,
    MetaLabel: 11,
    MetaValue: 12,
} as const;
type S = (typeof S)[keyof typeof S];

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>
  <fonts count="8">
    <font><sz val="10"/><color rgb="FF172033"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="18"/><color rgb="FF172033"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font>
    <font><b/><sz val="12"/><color rgb="FF4F46E5"/><name val="Calibri"/></font>
    <font><b/><sz val="15"/><color rgb="FF172033"/><name val="Calibri"/></font>
    <font><sz val="9"/><color rgb="FF64748B"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF172033"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF4F46E5"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF5F7FB"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFE2E8F0"/></left><right style="thin"><color rgb="FFE2E8F0"/></right><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>
    <border><left style="thin"><color rgb="FFE2E8F0"/></left><right style="thin"><color rgb="FFE2E8F0"/></right><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="13">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="bottom"/></xf>
    <xf numFmtId="0" fontId="6" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="bottom"/></xf>
    <xf numFmtId="0" fontId="5" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

type Cell = { v: ReportCell | null; s: S };

interface Sheet {
    name: string;
    rows: Cell[][];
    heights: Record<number, number>;
    widths: number[];
    merges: string[];
    /** 1-based header row, frozen and filterable. */
    headerRow?: number;
    headerWidth?: number;
    logo?: boolean;
}

const escapeXml = (value: string) =>
    value.replace(/[<>&'"]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[char]!)
        // Characters XML 1.0 does not allow.
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

const column = (index: number) => {
    let name = '';
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
};

function sheetXml(sheet: Sheet): string {
    const rows = sheet.rows.map((cells, r) => {
        const height = sheet.heights[r + 1];
        const xml = cells.map((cell, c) => {
            const ref = `${column(c)}${r + 1}`;
            if (cell.v == null || cell.v === '') return `<c r="${ref}" s="${cell.s}"/>`;
            if (typeof cell.v === 'number' && Number.isFinite(cell.v)) return `<c r="${ref}" s="${cell.s}"><v>${cell.v}</v></c>`;
            return `<c r="${ref}" s="${cell.s}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(cell.v))}</t></is></c>`;
        }).join('');
        return `<row r="${r + 1}"${height ? ` ht="${height}" customHeight="1"` : ''}>${xml}</row>`;
    }).join('');
    const frozen = sheet.headerRow
        ? `<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${sheet.headerRow}" topLeftCell="A${sheet.headerRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
        : '<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>';
    const filter = sheet.headerRow && sheet.headerWidth && sheet.rows.length > sheet.headerRow
        ? `<autoFilter ref="A${sheet.headerRow}:${column(sheet.headerWidth - 1)}${sheet.rows.length}"/>` : '';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
${frozen}
<sheetFormatPr defaultRowHeight="16"/>
<cols>${sheet.widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')}</cols>
<sheetData>${rows}</sheetData>
${filter}
${sheet.merges.length ? `<mergeCells count="${sheet.merges.length}">${sheet.merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>` : ''}
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
${sheet.logo ? '<drawing r:id="rId1"/>' : ''}
</worksheet>`;
}

/** Builds rows top to bottom, padding every row to the same width. */
class SheetBuilder {
    readonly sheet: Sheet;
    readonly noRecords: string;
    constructor(name: string, widths: number[], noRecords: string) {
        this.sheet = { name, rows: [], heights: {}, widths, merges: [] };
        this.noRecords = noRecords;
    }
    add(cells: Cell[], height?: number, mergeFrom?: number, mergeTo?: number) {
        this.sheet.rows.push(cells);
        const r = this.sheet.rows.length;
        if (height) this.sheet.heights[r] = height;
        if (mergeFrom != null && mergeTo != null && mergeTo > mergeFrom) this.sheet.merges.push(`${column(mergeFrom)}${r}:${column(mergeTo)}${r}`);
        return r;
    }
    blank(height = 8) { this.add([], height); }
    /** Title block: report title, business unit and period. `start` leaves room for the logo. */
    heading(doc: ReportDocument, title: string, start: number, width: number) {
        const pad = (cells: Cell[]) => [...Array.from({ length: start }, () => ({ v: null, s: S.Default })), ...cells];
        const end = Math.max(start, width - 1);
        this.add(pad([{ v: title, s: S.Title }]), 28, start, end);
        this.add(pad([{ v: doc.organization, s: S.MetaLabel }]), 18, start, end);
        this.add(pad([{ v: `${doc.labels.period}: ${doc.period}  ·  ${doc.labels.generated}: ${doc.generatedAt}`, s: S.Subtitle }]), 18, start, end);
    }
    table(table: ReportTable, { header = false } = {}) {
        const headerRow = this.add(table.columns.map((label) => ({ v: label, s: S.Header })), 22);
        if (header) {
            this.sheet.headerRow = headerRow;
            this.sheet.headerWidth = table.columns.length;
        }
        if (!table.rows.length) {
            const r = this.add(table.columns.map((_, c) => ({ v: c === 0 ? this.noRecords : null, s: S.Cell })));
            if (table.columns.length > 1) this.sheet.merges.push(`A${r}:${column(table.columns.length - 1)}${r}`);
            return;
        }
        for (const row of table.rows) {
            this.add(row.map((value, c) => ({
                v: value,
                s: typeof value === 'number' ? (table.moneyColumns?.includes(c) ? S.Money : S.Number) : S.Cell,
            })));
        }
    }
}

const fitWidths = (table: ReportTable) => table.columns.map((label, c) => Math.min(48, Math.max(
    c === 0 && label.length <= 4 ? 6 : 10,
    label.length + 3,
    ...table.rows.map((row) => String(row[c] ?? '').length + 2),
)));

function summarySheet(doc: ReportDocument): Sheet {
    const CARDS_PER_ROW = 4;
    const width = CARDS_PER_ROW * 2;
    const builder = new SheetBuilder('Summary', Array.from({ length: width }, () => 17), doc.labels.noRecords);
    builder.sheet.logo = true;
    builder.heading(doc, doc.title, 1, width);
    builder.blank(10);

    builder.add([{ v: doc.labels.filters, s: S.Section }], 20);
    for (const [label, value] of doc.filters) builder.add([{ v: label, s: S.MetaLabel }, { v: value, s: S.MetaValue }], undefined, 1, width - 1);
    builder.blank(10);

    builder.add([{ v: doc.labels.summary, s: S.Section }], 20);
    for (let i = 0; i < doc.cards.length; i += CARDS_PER_ROW) {
        const group = doc.cards.slice(i, i + CARDS_PER_ROW);
        const line = (pick: (card: ReportDocument['cards'][number]) => string | undefined, style: S) =>
            group.flatMap((card) => [{ v: pick(card) ?? '', s: style }, { v: null, s: style }]);
        const merge = (r: number) => group.forEach((_, g) => builder.sheet.merges.push(`${column(g * 2)}${r}:${column(g * 2 + 1)}${r}`));
        merge(builder.add(line((card) => card.label, S.CardLabel), 18));
        merge(builder.add(line((card) => card.value, S.CardValue), 26));
        merge(builder.add(line((card) => card.caption, S.CardCaption), 16));
        builder.blank(8);
    }

    for (const table of doc.overview) {
        builder.blank(6);
        builder.add([{ v: table.title, s: S.Section }], 20);
        builder.table(table);
    }
    return builder.sheet;
}

function detailSheet(doc: ReportDocument, table: ReportTable): Sheet {
    const widths = fitWidths(table);
    const builder = new SheetBuilder(table.sheet, widths, doc.labels.noRecords);
    builder.heading(doc, table.title, 0, Math.min(widths.length, 8));
    builder.blank(8);
    builder.table(table, { header: true });
    return builder.sheet;
}

const LOGO_WIDTH = 64;
const LOGO_HEIGHT = 54;

function drawingXml() {
    const emu = (px: number) => Math.round(px * 9525);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${emu(8)}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${emu(6)}</xdr:rowOff></xdr:from>
<xdr:ext cx="${emu(LOGO_WIDTH)}" cy="${emu(LOGO_HEIGHT)}"/>
<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(LOGO_WIDTH)}" cy="${emu(LOGO_HEIGHT)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>
<xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;
}

async function loadLogo(url: string): Promise<Uint8Array | null> {
    try {
        const response = await fetch(url);
        if (!response.ok || !response.headers.get('content-type')?.includes('png')) return null;
        return new Uint8Array(await response.arrayBuffer());
    } catch {
        return null;
    }
}

/** The .xlsx file bytes; `logo` is a PNG for the summary sheet (skipped when null). */
export function buildAssetReportXlsx(doc: ReportDocument, logo: Uint8Array | null): Uint8Array {
    const summary = summarySheet(doc);
    if (!logo) summary.logo = false;
    const sheets = [summary, ...doc.details.map((table) => detailSheet(doc, table))];
    const encoder = new TextEncoder();
    const entries: ZipEntry[] = [];
    const add = (path: string, content: string | Uint8Array) =>
        entries.push({ path, data: typeof content === 'string' ? encoder.encode(content) : content });

    add('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n')}
${summary.logo ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}
</Types>`);
    add('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`);
    const names = new Set<string>();
    const sheetName = (name: string, i: number) => {
        let clean = name.replace(/[[\]:*?/\\]/g, '').slice(0, 31) || `Sheet${i + 1}`;
        while (names.has(clean)) clean = `${clean.slice(0, 28)} ${i + 1}`;
        names.add(clean);
        return escapeXml(clean);
    };
    add('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets.map((sheet, i) => `<sheet name="${sheetName(sheet.name, i)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
</workbook>`);
    add('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n')}
<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`);
    add('xl/styles.xml', STYLES_XML);
    sheets.forEach((sheet, i) => add(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheet)));
    if (summary.logo && logo) {
        add('xl/worksheets/_rels/sheet1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`);
        add('xl/drawings/drawing1.xml', drawingXml());
        add('xl/drawings/_rels/drawing1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>
</Relationships>`);
        add('xl/media/image1.png', logo);
    }

    return createZip(entries);
}

export async function exportAssetReportXlsx(doc: ReportDocument, filename: string, logoUrl: string) {
    const bytes = buildAssetReportXlsx(doc, await loadLogo(logoUrl));
    const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
