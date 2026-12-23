import { createZip } from "@/lib/xlsx-zip";
import type { Metric, ReportView } from "./report";
import type { Company, Logo } from "./useCompany";

type Style = { color?: string; size?: number; bold?: boolean; fill?: string; align?: string; plain?: boolean; percent?: boolean };

// Use the same colors as the page and PDF. The shared writer only supports one plain table style.
const styles = {
    base: { plain: true },
    company: { size: 15, bold: true, plain: true },
    title: { size: 12, bold: true, plain: true },
    muted: { color: "64748B", plain: true },
    heading: { color: "5B6475", bold: true, fill: "F1F3F7", align: "center" },
    label: { bold: true, align: "left" },
    value: { align: "center" },
    joins: { color: "047857", align: "center" },
    exits: { color: "DC2626", align: "center" },
    rate: { bold: true, align: "center", percent: true },
    totalHeading: { color: "234A95", bold: true, fill: "F1F3F7", align: "center" },
    total: { color: "234A95", bold: true, align: "center" },
    totalRate: { color: "234A95", bold: true, align: "center", percent: true },
} satisfies Record<string, Style>;
type StyleName = keyof typeof styles;
type Cell = { value: string | number; style: StyleName };
type Row = { height: number; cells: Cell[] };

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const OFFICE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const HEADER_ROW = 5;
const DRAWING = "http://schemas.openxmlformats.org/drawingml/2006";

function escapeXml(value: string) {
    const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
    return value.replace(/[&<>"]/g, (char) => entities[char]);
}

// Each style owns the font and fill at its own position. Excel reserves the first two fills.
function stylesXml() {
    const list: Style[] = Object.values(styles);
    const fonts = list.map(({ bold, size = 10, color = "1E1B2E" }) =>
        `<font>${bold ? "<b/>" : ""}<sz val="${size}"/><color rgb="FF${color}"/><name val="Segoe UI"/></font>`);
    const fills = list.map(({ fill }) => fill
        ? `<fill><patternFill patternType="solid"><fgColor rgb="FF${fill}"/></patternFill></fill>`
        : '<fill><patternFill patternType="none"/></fill>');
    const edges = ["left", "right", "top", "bottom"]
        .map((side) => `<${side} style="thin"><color rgb="FFDFE3EA"/></${side}>`).join("");
    const formats = list.map(({ align, plain, percent }, i) =>
        `<xf numFmtId="${percent ? 10 : 0}" fontId="${i}" fillId="${i + 2}" borderId="${plain ? 0 : 1}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">` +
        `<alignment vertical="center"${align ? ` horizontal="${align}" wrapText="1"` : ""}/></xf>`);

    return `${XML}<styleSheet xmlns="${MAIN}">
        <fonts count="${fonts.length}">${fonts.join("")}</fonts>
        <fills count="${fills.length + 2}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fills.join("")}</fills>
        <borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${edges}<diagonal/></border></borders>
        <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
        <cellXfs count="${formats.length}">${formats.join("")}</cellXfs>
        <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
    </styleSheet>`;
}

function valueStyle(metric: Metric, isTotal: boolean): StyleName {
    if (isTotal) return metric === "rate" ? "totalRate" : "total";
    return metric === "joins" || metric === "exits" || metric === "rate" ? metric : "value";
}

// Store percentages as numbers so Excel can sort and calculate with them. N/A stays as text.
function cellValue(value: string | number) {
    return typeof value === "string" && value.endsWith("%") ? Number((parseFloat(value) / 100).toFixed(4)) : value;
}

function reportRows(view: ReportView, company: Company, t: (key: string) => string): Row[] {
    const { groups, rows, period, missing } = view;
    const isTotal = (index: number) => groups[index].id === "total";
    // The logo floats over the first column, so the heading starts in the second.
    const heading = (value: string, style: StyleName): Cell[] =>
        company.logo ? [{ value: "", style: "base" }, { value, style }] : [{ value, style }];
    const result: Row[] = [
        { height: 24, cells: heading(company.name, "company") },
        { height: 20, cells: heading(t("Turnover Rate"), "title") },
        { height: 18, cells: heading(period, "muted") },
        { height: 8, cells: [] },
        {
            height: 36,
            cells: [
                { value: t("Description"), style: "heading" },
                ...groups.map((group, i): Cell => ({ value: group.name, style: isTotal(i) ? "totalHeading" : "heading" })),
            ],
        },
        ...rows.map(({ key, label, cells }): Row => ({
            height: 24,
            cells: [
                { value: label, style: "label" },
                ...cells.map((cell, i): Cell => ({ value: cellValue(cell.value), style: valueStyle(key, isTotal(i)) })),
            ],
        })),
    ];
    if (missing) {
        const note = t("Excluded inactive employees without a dated exit") + ": " + missing;
        result.push({ height: 8, cells: [] }, { height: 18, cells: [{ value: note, style: "muted" }] });
    }
    return result;
}

function columnName(index: number): string {
    const letter = String.fromCharCode(65 + (index % 26));
    return index < 26 ? letter : columnName(Math.floor(index / 26) - 1) + letter;
}

function sheetXml(rows: Row[], hasLogo: boolean) {
    const styleIds = Object.keys(styles);
    const data = rows.map(({ height, cells }, r) => {
        const xml = cells.map(({ value, style }, c) => {
            const attributes = `r="${columnName(c)}${r + 1}" s="${styleIds.indexOf(style)}"`;
            return typeof value === "number"
                ? `<c ${attributes}><v>${value}</v></c>`
                : `<c ${attributes} t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;
        });
        return `<row r="${r + 1}" ht="${height}" customHeight="1">${xml.join("")}</row>`;
    });
    const branches = rows[HEADER_ROW - 1].cells.length;

    return `${XML}<worksheet xmlns="${MAIN}" xmlns:r="${OFFICE}">
        <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
        <sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane xSplit="1" ySplit="${HEADER_ROW}" topLeftCell="B${HEADER_ROW + 1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>
        <cols><col min="1" max="1" width="36" customWidth="1"/><col min="2" max="${branches}" width="24" customWidth="1"/></cols>
        <sheetData>${data.join("")}</sheetData>
        <pageMargins left="0.4" right="0.4" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>
        <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
        ${hasLogo ? '<drawing r:id="rId1"/>' : ""}
    </worksheet>`;
}

// Fit the logo beside the three heading rows. Excel measures drawings in EMUs, 9525 per pixel.
function drawingXml({ width, height }: Logo) {
    const scale = Math.min(180 / width, 70 / height);
    const size = `cx="${Math.round(width * scale * 9525)}" cy="${Math.round(height * scale * 9525)}"`;
    return `${XML}<xdr:wsDr xmlns:xdr="${DRAWING}/spreadsheetDrawing" xmlns:a="${DRAWING}/main" xmlns:r="${OFFICE}">
        <xdr:oneCellAnchor>
            <xdr:from><xdr:col>0</xdr:col><xdr:colOff>76200</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>57150</xdr:rowOff></xdr:from>
            <xdr:ext ${size}/>
            <xdr:pic>
                <xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
                <xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
                <xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${size}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>
            </xdr:pic>
            <xdr:clientData/>
        </xdr:oneCellAnchor>
    </xdr:wsDr>`;
}

function logoFiles(logo: Logo): Record<string, string | Uint8Array> {
    const relation = (type: string, target: string) =>
        `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/${type}" Target="${target}"/></Relationships>`;
    return {
        "xl/worksheets/_rels/sheet1.xml.rels": relation("drawing", "../drawings/drawing1.xml"),
        "xl/drawings/drawing1.xml": drawingXml(logo),
        "xl/drawings/_rels/drawing1.xml.rels": relation("image", "../media/logo.png"),
        "xl/media/logo.png": Uint8Array.from(atob(logo.png.split(",")[1]), (char) => char.charCodeAt(0)),
    };
}

/** Build a one-sheet workbook named after the month. */
export function reportXlsx(view: ReportView, company: Company, t: (key: string) => string) {
    const part = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
    const { logo } = company;
    const drawingType = "application/vnd.openxmlformats-officedocument.drawing+xml";
    const files: Record<string, string | Uint8Array> = {
        "[Content_Types].xml": `${XML}<Types xmlns="${PACKAGE}/content-types">
            <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
            <Default Extension="xml" ContentType="application/xml"/>
            ${logo ? `<Default Extension="png" ContentType="image/png"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="${drawingType}"/>` : ""}
            <Override PartName="/xl/workbook.xml" ContentType="${part}sheet.main+xml"/>
            <Override PartName="/xl/styles.xml" ContentType="${part}styles+xml"/>
            <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${part}worksheet+xml"/>
        </Types>`,
        "_rels/.rels": `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
        "xl/workbook.xml": `${XML}<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><sheets><sheet name="${escapeXml(view.month)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
        "xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="${PACKAGE}/relationships">
            <Relationship Id="rId1" Type="${OFFICE}/worksheet" Target="worksheets/sheet1.xml"/>
            <Relationship Id="rId2" Type="${OFFICE}/styles" Target="styles.xml"/>
        </Relationships>`,
        "xl/styles.xml": stylesXml(),
        "xl/worksheets/sheet1.xml": sheetXml(reportRows(view, company, t), Boolean(logo)),
        ...(logo && logoFiles(logo)),
    };
    const encoder = new TextEncoder();
    return createZip(Object.entries(files).map(([path, content]) => ({
        path,
        data: typeof content === "string" ? encoder.encode(content) : content,
    })));
}
