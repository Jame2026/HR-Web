import { createZip } from "../../../../lib/xlsx-zip";
import { assetStatusConfig } from "../assetStatuses";
import { formatExportDate } from "../assetDates";
import { personName } from "../itUtils";
import type { ITAsset } from "../types";
import { WARRANTY_MONTHS_HEADER, warrantyMonths } from "../warrantyDates";

/** Latest assign / return date per asset id, as the Register table shows them. */
export type AssetLifecycleDates = { assigned: Map<string, string>; returned: Map<string, string> };

type Value = string | number | null | undefined;
type Column = { header: string; width: number; value: (asset: ITAsset, index: number) => Value; money?: boolean };
type Section = { title: string; columns: Column[] };

function sections(lifecycle?: AssetLifecycleDates, template = false): Section[] {
    const groups: Section[] = [
        {
            title: "ASSET IDENTIFICATION",
            columns: [
                { header: "No.", width: 6, value: (_, index) => index + 1 },
                { header: "Business Unit (BU)", width: 26, value: (a) => a.branches?.name },
                { header: "Brand", width: 14, value: (a) => a.brand },
                { header: "Asset Model", width: 24, value: (a) => a.branch_model?.trim() || a.name },
                { header: "Asset Tag", width: 20, value: (a) => a.asset_tag },
                { header: "Serial Number", width: 18, value: (a) => a.serial_number },
                { header: "Phone Number", width: 16, value: (a) => a.phone_number },
                { header: "Use For", width: 16, value: (a) => a.use_for },
                { header: "Specs", width: 45, value: (a) => a.specs },
                { header: "Category", width: 16, value: (a) => a.category },
                { header: "Type", width: 14, value: (a) => a.type },
                { header: "Physical Location / Branch", width: 22, value: (a) => a.site },
                { header: "Condition", width: 12, value: (a) => a.condition },
                { header: "Condition Notes", width: 28, value: (a) => a.condition_notes },
                { header: "Status", width: 14, value: (a) => assetStatusConfig(a).label },
                { header: "Assigned To", width: 22, value: (a) => (a.employees ? personName(a.employees) : "") },
                { header: "Department", width: 18, value: (a) => a.employees?.department },
                { header: "Division", width: 18, value: (a) => a.employees?.division },
                { header: "Assigned Date", width: 14, value: (a) => formatExportDate(lifecycle?.assigned.get(a.id)) },
                { header: "Return Date", width: 14, value: (a) => formatExportDate(lifecycle?.returned.get(a.id)) },
                { header: "Accessory", width: 28, value: (a) => a.description },
                { header: "Registered At", width: 14, value: (a) => formatExportDate(a.created_at) },
            ],
        },
        {
            title: "FINANCIAL & LIFECYCLE",
            columns: [
                { header: "Lifecycle Period (years)", width: 12, value: (a) => a.lifecycle_years },
                { header: "Vendor / Supplier", width: 22, value: (a) => a.vendor_supplier },
                { header: "Vendor Phone", width: 16, value: (a) => a.vendor_phone },
                { header: "Vendor Telegram", width: 22, value: (a) => (a.vendor_telegram ? `@${a.vendor_telegram}` : "") },
                { header: "Currency", width: 10, value: (a) => (a.price == null ? "" : a.price_currency || "USD") },
                { header: "Asset Cost", width: 14, value: (a) => (a.price == null ? null : Number(a.price)), money: true },
                { header: "Purchase Date", width: 14, value: (a) => formatExportDate(a.purchase_date) },
                { header: WARRANTY_MONTHS_HEADER, width: 14, value: warrantyMonths },
                { header: "Warranty From", width: 14, value: (a) => formatExportDate(a.warranty_from) },
                { header: "Warranty To", width: 14, value: (a) => formatExportDate(a.warranty_to) },
            ],
        },
    ];
    // The import template adds Quantity (several identical untagged units in one row); the export has one row per asset.
    if (template)
        groups.push({ title: "IMPORT", columns: [{ header: "Quantity", width: 10, value: () => null }] });
    return groups;
}

const escape = (text: string) =>
    text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
        // Drop control characters XML cannot hold (keep tab and newline).
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

function columnName(index: number): string {
    let name = "";
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    return name;
}

// Header look matches the employee export: sections alternate light gray / light blue on both header rows,
// bold black Poppins, thin gray borders, centered.
// Cell styles: 0 default, 1 header gray, 2 header blue, 3 data, 4 data wrapped, 5 money.
const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>
<fonts count="2"><font><sz val="10"/><name val="Poppins"/></font><font><b/><sz val="11"/><name val="Poppins"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDAE9F8"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFB8B8B8"/></left><right style="thin"><color rgb="FFB8B8B8"/></right><top style="thin"><color rgb="FFB8B8B8"/></top><bottom style="thin"><color rgb="FFB8B8B8"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="6">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** Column width that fits the bold header in at most two lines of the 42pt header row (about 1.3 units per character). */
function headerWidth(column: Column): number {
    return Math.max(column.width, Math.ceil(Math.ceil(column.header.length / 2) * 1.3) + 2);
}

function cell(reference: string, value: Value, style: number): string {
    if (typeof value === "number" && Number.isFinite(value)) return `<c r="${reference}" s="${style}"><v>${value}</v></c>`;
    const text = value == null ? "" : String(value);
    if (!text) return `<c r="${reference}" s="${style}"/>`;
    return `<c r="${reference}" s="${text.includes("\n") ? 4 : style}" t="inlineStr"><is><t xml:space="preserve">${escape(text)}</t></is></c>`;
}

/** Register Asset export: section titles on row 1, column headers on row 2, one asset per row after. */
export function buildAssetRegisterXlsx(assets: ITAsset[], lifecycle?: AssetLifecycleDates, template = false): Uint8Array {
    const groups = sections(lifecycle, template);
    const columns = groups.flatMap((group) => group.columns);
    const last = columnName(columns.length - 1);

    let start = 0;
    const merges: string[] = [];
    const sectionCells: string[] = [];
    const headerStyle: number[] = [];
    groups.forEach((group, index) => {
        const end = start + group.columns.length - 1;
        const style = index % 2 === 0 ? 1 : 2; // alternate gray / blue per section
        for (let i = start; i <= end; i++) {
            headerStyle[i] = style;
            sectionCells.push(cell(`${columnName(i)}1`, i === start ? group.title : "", style));
        }
        if (end > start) merges.push(`<mergeCell ref="${columnName(start)}1:${columnName(end)}1"/>`);
        start = end + 1;
    });
    const headerCells = columns.map((column, i) => cell(`${columnName(i)}2`, column.header, headerStyle[i]));
    const dataRows = assets.map((asset, index) => {
        const row = index + 3;
        const cells = columns.map((column, i) => cell(`${columnName(i)}${row}`, column.value(asset, index), column.money ? 5 : 3));
        return `<row r="${row}">${cells.join("")}</row>`;
    });

    const lastRow = Math.max(2, assets.length + 2);
    // Filter buttons only help on data; an empty template stays clean.
    const filter = template ? "" : `<autoFilter ref="A2:${last}${lastRow}"/>`;
    const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${last}${lastRow}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${columns.map((column, i) => `<col min="${i + 1}" max="${i + 1}" width="${headerWidth(column)}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1" ht="32" customHeight="1">${sectionCells.join("")}</row><row r="2" ht="42" customHeight="1">${headerCells.join("")}</row>${dataRows.join("")}</sheetData>${filter}<mergeCells count="${merges.length}">${merges.join("")}</mergeCells><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.3" footer="0.3"/></worksheet>`;

    const now = new Date().toISOString().slice(0, 19) + "Z";
    const files: Record<string, string> = {
        "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>',
        "_rels/.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>',
        "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Asset Register" sheetId="1" r:id="rId1"/></sheets>${template ? "" : `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'Asset Register'!$A$2:$${last}$${lastRow}</definedName></definedNames>`}</workbook>`,
        "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
        "docProps/core.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${template ? "Asset Import Template" : "Asset Register"}</dc:title><dc:creator>HRM System</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`,
        "docProps/app.xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>',
        "xl/styles.xml": STYLES_XML,
        "xl/worksheets/sheet1.xml": worksheet,
    };
    return createZip(Object.entries(files).map(([path, xml]) => ({ path, data: new TextEncoder().encode(xml) })));
}

function downloadXlsx(bytes: Uint8Array, filename: string) {
    const url = URL.createObjectURL(
        new Blob([Uint8Array.from(bytes).buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportITAssetsXLSX(assets: ITAsset[], lifecycle?: AssetLifecycleDates): Promise<boolean> {
    downloadXlsx(buildAssetRegisterXlsx(assets, lifecycle), `asset_register_${new Date().toISOString().slice(0, 10)}.xlsx`);
    return true;
}

/** Empty import template with the same section and column headers as the export. */
export function downloadAssetImportTemplate() {
    downloadXlsx(buildAssetRegisterXlsx([], undefined, true), "asset_import_template.xlsx");
}
