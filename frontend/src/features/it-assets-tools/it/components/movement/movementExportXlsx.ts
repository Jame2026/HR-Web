import { createZip, type ZipEntry } from '@/lib/xlsx-zip';
import { MOVEMENT_EXPORT_COLUMNS, type MovementExportRow, type MovementKind } from './movementExport';

/**
 * Styled Excel file for the Asset Movement export: the Movement text of each row is coloured by its
 * type (the same accents as the movement cards), with a Legend sheet. Written here because the shared
 * plain writer has no cell styles.
 */

/** Movement text colour (ARGB) of each type, in style order. */
export const MOVEMENT_COLORS: Record<MovementKind, { label: string; text: string }> = {
    register: { label: 'Registered', text: 'FF4338CA' },
    transfer: { label: 'Transfer / Change Status', text: 'FFB45309' },
    assign: { label: 'Assigned', text: 'FF0369A1' },
    return: { label: 'Returned', text: 'FF047857' },
    planned: { label: 'Planned Assignment', text: 'FF7E22CE' },
    other: { label: 'Other activity (repair, status)', text: 'FF475569' },
};
const KINDS = Object.keys(MOVEMENT_COLORS) as MovementKind[];

// Fonts: 0 normal, 1 header (bold white), 2+k bold in the type colour.
// Fills: 0 none, 1 gray125 (required), 2 header (grey 50%).
// Cell styles: 0 default, 1 header, 2 cell, 3+k Movement cell of type k (coloured text only).
const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="${2 + KINDS.length}">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
${KINDS.map((kind) => `<font><b/><sz val="11"/><color rgb="${MOVEMENT_COLORS[kind].text}"/><name val="Calibri"/></font>`).join('\n')}
</fonts>
<fills count="3">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF808080"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFE5E7EB"/></left><right style="thin"><color rgb="FFE5E7EB"/></right><top style="thin"><color rgb="FFE5E7EB"/></top><bottom style="thin"><color rgb="FFE5E7EB"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${3 + KINDS.length}">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
${KINDS.map((_, k) => `<xf numFmtId="0" fontId="${2 + k}" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>`).join('\n')}
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const escapeXml = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
        // Control characters are not allowed in XML.
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const columnName = (index: number) => {
    let name = '';
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
};
const cell = (ref: string, value: string | number, style: number) =>
    typeof value === 'number'
        ? `<c r="${ref}" s="${style}"><v>${value}</v></c>`
        : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;

function sheetXml(header: readonly string[], rows: Array<{ values: Array<string | number>; styles: number[] }>, widths: number[], frozen: boolean) {
    const lastRef = `${columnName(header.length - 1)}${rows.length + 1}`;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<dimension ref="A1:${lastRef}"/>
<sheetViews><sheetView workbookViewId="0">${frozen ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="20" customHeight="1"/>
<cols>${widths.map((width, c) => `<col min="${c + 1}" max="${c + 1}" width="${width}" customWidth="1"/>`).join('')}</cols>
<sheetData>
<row r="1" ht="24" customHeight="1">${header.map((label, c) => cell(`${columnName(c)}1`, label, 1)).join('')}</row>
${rows.map((row, r) => `<row r="${r + 2}" ht="20" customHeight="1">${row.values.map((value, c) => cell(`${columnName(c)}${r + 2}`, value, row.styles[c])).join('')}</row>`).join('\n')}
</sheetData>
${frozen && rows.length ? `<autoFilter ref="A1:${lastRef}"/>` : ''}
</worksheet>`;
}

/** Builds the workbook: sheet 1 Movements (one row per event), sheet 2 Legend. */
export function buildMovementXlsx(rows: Array<{ kind: MovementKind; row: MovementExportRow }>): Uint8Array {
    const movementColumn = MOVEMENT_EXPORT_COLUMNS.indexOf('Movement');
    const movementRows = rows.map(({ kind, row }) => {
        const k = KINDS.indexOf(kind);
        return {
            // One line per cell, so every row has the same height.
            values: MOVEMENT_EXPORT_COLUMNS.map((column) => {
                const value = row[column] ?? '';
                return typeof value === 'string' ? value.replace(/\s*\n\s*/g, ' · ') : value;
            }),
            styles: MOVEMENT_EXPORT_COLUMNS.map((_, c) => (c === movementColumn ? 3 + k : 2)),
        };
    });
    // Wide enough for the header and its filter button; long text stays on one line (full text in the cell).
    const widths = MOVEMENT_EXPORT_COLUMNS.map((column, c) => Math.max(column.length + 6, Math.min(50,
        Math.max(0, ...movementRows.map((row) => String(row.values[c]).length + 2)))));
    const legendRows = KINDS.map((kind, k) => ({ values: [MOVEMENT_COLORS[kind].label], styles: [3 + k] }));

    const encoder = new TextEncoder();
    const entries: ZipEntry[] = [];
    const add = (path: string, content: string) => entries.push({ path, data: encoder.encode(content) });
    add('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`);
    add('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`);
    add('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="Movements" sheetId="1" r:id="rId1"/><sheet name="Legend" sheetId="2" r:id="rId2"/></sheets>
${movementRows.length ? '<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Movements!$A$1:$' + columnName(MOVEMENT_EXPORT_COLUMNS.length - 1) + '$' + (movementRows.length + 1) + '</definedName></definedNames>' : ''}
</workbook>`);
    add('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`);
    add('xl/styles.xml', STYLES_XML);
    add('xl/worksheets/sheet1.xml', sheetXml(MOVEMENT_EXPORT_COLUMNS, movementRows, widths, true));
    add('xl/worksheets/sheet2.xml', sheetXml(['Movement colour'], legendRows, [36], false));
    return createZip(entries);
}

export function exportMovementXlsx(rows: Array<{ kind: MovementKind; row: MovementExportRow }>, filename: string) {
    const bytes = buildMovementXlsx(rows);
    const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
