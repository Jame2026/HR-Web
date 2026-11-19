import template from "./employeeFormXlsxTemplate";

const columnIndex = (name: string) => Array.from(name).reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1;
// Include NSSF Registered in the NSSF title even when its reference title starts later.
const sectionStarts = template.groups.map(group => group.title.trim().toLowerCase() === "nssf info"
  ? template.headers.indexOf("NSSF Registered") : columnIndex(group.ref.replace(/\d+$/, "")));
const sectionColor = (column: number) => sectionStarts.filter(start => start <= column).length % 2 === 1 ? 0 : 1;
const columnName = (index: number): string => index < 26 ? String.fromCharCode(65 + index) : columnName(Math.floor(index / 26) - 1) + String.fromCharCode(65 + index % 26);
const sectionRanges = sectionStarts.map((start, index) => ({ start, end: (sectionStarts[index + 1] ?? template.headers.length) - 1 }));
const mergedSections = sectionRanges.filter(range => range.start !== range.end);
export const employeeXlsxMergesXml = `<mergeCells count="${mergedSections.length}">${mergedSections.map(range => `<mergeCell ref="${columnName(range.start)}1:${columnName(range.end)}1"/>`).join("")}</mergeCells>`;

const sectionTitles = new Map(template.groups.map((group, index) => [sectionStarts[index], group.title.replace(/Training History Info\s*Training History Info\s*/g, "Training History Info")]));
const escapeTitle = (title: string) => title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** Header variants follow the unfilled data styles; dates use explicit DD/MM/YYYY formatting. */
export function employeeXlsxStyle(sourceStyle: string, column: number): string {
  return String(sourceXfs.length * 2 + Number(sourceStyle) * 2 + sectionColor(column));
}

export function employeeXlsxWrappedStyle(sourceStyle: string): string {
  return String(sourceXfs.length + Number(sourceStyle));
}

const sourceXfs = template.stylesXml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)![1].match(/<xf\b[^>]*\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g)!;
const center = (xf: string, wrap: boolean) => xf
  .replace(/\sapplyAlignment="[^"]*"/g, "")
  .replace(/<alignment\b[^>]*\/>/, "")
  .replace(/\/>$/, "></xf>")
  .replace("</xf>", `<alignment horizontal="center" vertical="center" wrapText="${wrap ? 1 : 0}" shrinkToFit="${wrap ? 0 : 1}"/></xf>`)
  .replace("<xf ", '<xf applyAlignment="1" ');
const bodyXfs = sourceXfs.map(xf => center(xf.replace(/fillId="\d+"/, 'fillId="0"').replace(/numFmtId="14"/g, 'numFmtId="164"'), false));
const wrappedBodyXfs = sourceXfs.map(xf => center(xf.replace(/fillId="\d+"/, 'fillId="0"').replace(/numFmtId="14"/g, 'numFmtId="164"'), true));
const headerBorderId = Number(template.stylesXml.match(/<borders\b[^>]*count="(\d+)"/)![1]);
const headerBorderXml = `<border>${["left", "right", "top", "bottom"].map(side => `<${side} style="thin"><color rgb="FFB8B8B8"/></${side}>`).join("")}<diagonal/></border>`;
const coloredXfs = sourceXfs.flatMap(xf => [2, 3].map(fill => center(xf
  .replace(/fillId="\d+"/, `fillId="${fill}"`)
  .replace(/fontId="\d+"/, 'fontId="2"')
  .replace(/borderId="\d+"/, `borderId="${headerBorderId}"`)
  .replace(/\s(?:applyFill|applyFont|applyAlignment|applyBorder)="[^"]*"/g, "")
  .replace("<xf ", '<xf applyFill="1" applyFont="1" applyBorder="1" '), false)));

export const employeeXlsxStylesXml = template.stylesXml
  .replace(/(<styleSheet\b[^>]*>)/, '$1<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>')
  .replace(/<borders\b([^>]*)>([\s\S]*?)<\/borders>/, (_, attributes: string, borders: string) => `<borders${attributes.replace(/count="\d+"/, `count="${headerBorderId + 1}"`)}>${borders}${headerBorderXml}</borders>`)
  .replace(/<fonts\b[^>]*>[\s\S]*?<\/fonts>/, fonts => fonts.replace(/<color\b[^>]*\/>/g, "").replace(/<name val="[^"]*"\s*\/>/g, '<name val="Poppins"/>'))
  .replace(/<fills\b[^>]*>[\s\S]*?<\/fills>/, '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDAE9F8"/></patternFill></fill></fills>')
  .replace(/<cellXfs\b[^>]*>[\s\S]*?<\/cellXfs>/, `<cellXfs count="${sourceXfs.length + wrappedBodyXfs.length + coloredXfs.length}">${bodyXfs.join("")}${wrappedBodyXfs.join("")}${coloredXfs.join("")}</cellXfs>`);

export const employeeXlsxHeaderRowsXml = template.headerRowsXml
  .replace(/<c r="([A-Z]+)1"([^>]*)>[\s\S]*?<\/c>/g, (_, column: string, attributes: string) => `<c r="${column}1"${attributes}><is><t xml:space="preserve">${escapeTitle(sectionTitles.get(columnIndex(column)) || "")}</t></is></c>`)
  .replace(/<row r="1" ht="[^"]*"/, '<row r="1" ht="32"')
  .replace(/<row r="2" ht="[^"]*"/, '<row r="2" ht="42"')
  .replace(/Training History Info\s*Training History Info\s*/g, "Training History Info")
  .replace(/(<t\b[^>]*>)([\s\S]*?)(<\/t>)/g, (_, open: string, text: string, close: string) => `${open}${text.replace(/\s*\r?\n\s*/g, " ").trim()}${close}`)
  .replace(/<c r="([A-Z]+)(\d+)" s="(\d+)"/g,
    (_, column: string, row: string, sourceStyle: string) => `<c r="${column}${row}" s="${employeeXlsxStyle(sourceStyle, columnIndex(column))}"`);
