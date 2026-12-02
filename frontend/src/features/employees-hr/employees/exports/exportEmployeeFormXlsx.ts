import { createZip } from "@/lib/xlsx-zip";
import template from "./employeeFormXlsxTemplate";
import { employeeXlsxStylesXml, employeeXlsxHeaderRowsXml, employeeXlsxMergesXml, employeeXlsxWrappedStyle } from "./employeeFormXlsxStyles";
import { EMPLOYEE_XLSX_DATE_COLUMNS, EMPLOYEE_XLSX_NUMBER_COLUMNS, getEmployeeFormXlsxRows, type EmployeeXlsxSource, type EmployeeXlsxValue } from "./employeeFormXlsxData";
import { employeeExportTextRuns, resolveEmployeeKhmerFont, type EmployeeKhmerFont } from "./employeeExportFonts";

const escape = (value: unknown) => Array.from(String(value ?? "")).filter(character => character.charCodeAt(0) >= 32 || "\t\n\r".includes(character)).join("").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character]!);
const columnName = (index: number): string => index < 26 ? String.fromCharCode(65 + index) : columnName(Math.floor(index / 26) - 1) + String.fromCharCode(65 + index % 26);
const dataStyles = new Map(template.dataStyles.map(cell => [cell.ref, cell.style]));

function rowXml(row: EmployeeXlsxValue[], index: number, khmerFont: EmployeeKhmerFont): string {
  const lineCount = Math.max(1, ...row.map(value => typeof value === "string" ? value.split(/\r?\n/).length : 1));
  const height = Math.max(45, lineCount * 24 + 8);
  return `<row r="${index + 3}" ht="${height}" customHeight="1">${row.map((value, column) => cellXml(value, column, index + 3, khmerFont)).join("")}</row>`;
}

function calendarDate(value: string) {
  const ymd = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  const dmy = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!ymd && !dmy) return null;
  const [year, month, day] = ymd ? ymd.slice(1).map(Number) : [Number(dmy![3]), Number(dmy![2]), Number(dmy![1])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return {
    year: String(year),
    month: String(month).padStart(2, "0"),
    day: String(day).padStart(2, "0"),
    serial: (date.getTime() - Date.UTC(1899, 11, 30)) / 86_400_000,
  };
}

function dateSerial(value: EmployeeXlsxValue): number | null {
  return typeof value === "string" && value ? calendarDate(value)?.serial ?? null : null;
}

function formatDateText(value: string): string {
  return value.replace(/\d{4}-\d{2}-\d{2}(?:T[^\s]*)?/g, match => {
    const date = calendarDate(match);
    return date ? `${date.day}/${date.month}/${date.year}` : match;
  });
}

function cellXml(value: EmployeeXlsxValue, column: number, row: number, khmerFont: EmployeeKhmerFont): string {
  const name = columnName(column);
  const reference = `${name}${row}`;
  // Data cells keep the reference formatting; colors are customized only in headers.
  let style = dataStyles.get(name) || "12";
  if (EMPLOYEE_XLSX_DATE_COLUMNS.includes(column) && typeof value === "string") value = formatDateText(value);
  const date = EMPLOYEE_XLSX_DATE_COLUMNS.includes(column) ? dateSerial(value) : null;
  if (date !== null) { style = style === "9" || style === "10" || style === "11" ? "11" : "14"; value = date; }
  if (EMPLOYEE_XLSX_NUMBER_COLUMNS.includes(column) && typeof value === "string" && /^-?\d+(?:\.\d+)?$/.test(value)) value = Number(value);
  if (typeof value === "string" && value.includes("\n")) style = employeeXlsxWrappedStyle(style);
  if (typeof value === "number" && Number.isFinite(value)) return `<c r="${reference}" s="${style}" t="n"><v>${value}</v></c>`;
  if (typeof value === "boolean") return `<c r="${reference}" s="${style}" t="b"><v>${value ? 1 : 0}</v></c>`;
  if (typeof value === "string" && /[\u1780-\u17ff\u19e0-\u19ff]/u.test(value)) {
    const runs = employeeExportTextRuns(value, khmerFont).map(run => `<r><rPr><rFont val="${run.font}"/></rPr><t xml:space="preserve">${escape(run.text)}</t></r>`).join("");
    return `<c r="${reference}" s="${style}" t="inlineStr"><is>${runs}</is></c>`;
  }
  return `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
}

/** Reuses only the reference's formatting and headers; no reference employee data. */
export function buildEmployeeFormXlsx(sources: EmployeeXlsxSource[], khmerFont = resolveEmployeeKhmerFont()): Uint8Array {
  const rows = sources.flatMap((source, index) => getEmployeeFormXlsxRows(source, index + 1));
  if (rows.some(row => row.length !== template.headers.length)) throw new Error("Employee export column count does not match the template");
  const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${columnName(template.headers.length - 1)}${Math.max(2, rows.length + 2)}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>${template.columnsXml}<sheetData>${employeeXlsxHeaderRowsXml}${rows.map((row, index) => rowXml(row, index, khmerFont)).join("")}</sheetData>${employeeXlsxMergesXml}<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.3" footer="0.3"/></worksheet>`;
  const xmlFiles: Record<string, string> = {
    "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escape(template.sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdTheme" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>',
    "xl/styles.xml": employeeXlsxStylesXml,
    "xl/theme/theme1.xml": template.themeXml,
    "xl/worksheets/sheet1.xml": worksheet,
  };
  return createZip(Object.entries(xmlFiles).map(([path, xml]) => ({ path, data: new TextEncoder().encode(xml) })));
}

export function downloadEmployeeFormXlsx(sources: EmployeeXlsxSource[], filename: string): void {
  const bytes = buildEmployeeFormXlsx(sources);
  const url = URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
