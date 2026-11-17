import template from "./templates/employee-form-template.json";

const columnIndex = (name: string) => Array.from(name).reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1;
// NSSF Registered (BM) belongs to NSSF, whose merged title starts at BN.
const sectionStarts = template.groups.map(group => columnIndex(group.ref.replace(/\d+$/, "").replace(/^BN$/, "BM")));
const sectionColor = (column: number) => sectionStarts.filter(start => start <= column).length % 2 === 1 ? 0 : 1;
const columnName = (index: number): string => index < 26 ? String.fromCharCode(65 + index) : columnName(Math.floor(index / 26) - 1) + String.fromCharCode(65 + index % 26);
const sectionRanges = sectionStarts.map((start, index) => ({ start, end: (sectionStarts[index + 1] ?? template.headers.length) - 1 }));
const mergedSections = sectionRanges.filter(range => range.start !== range.end);
export const employeeXlsxMergesXml = `<mergeCells count="${mergedSections.length}">${mergedSections.map(range => `<mergeCell ref="${columnName(range.start)}1:${columnName(range.end)}1"/>`).join("")}</mergeCells>`;

const sectionTitles = new Map(template.groups.map((group, index) => [sectionStarts[index], group.title.replace(/Training History Info\s*Training History Info\s*/g, "Training History Info")]));
const escapeTitle = (title: string) => title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** Header variants follow the data styles, which retain formats with no fill. */
export function employeeXlsxStyle(sourceStyle: string, column: number): string {
  return String(sourceXfs.length + Number(sourceStyle) * 2 + sectionColor(column));
}

const sourceXfs = template.stylesXml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)![1].match(/<xf\b[^>]*\/>|<xf\b[^>]*>[\s\S]*?<\/xf>/g)!;
const bodyXfs = sourceXfs.map(xf => xf.replace(/fillId="\d+"/, 'fillId="0"'));
const coloredXfs = sourceXfs.flatMap(xf => [2, 3].map(fill => xf
  .replace(/fillId="\d+"/, `fillId="${fill}"`)
  .replace(/fontId="\d+"/, 'fontId="2"')
  .replace(/borderId="\d+"/, 'borderId="1"')
  .replace(/\s(?:applyFill|applyFont|applyAlignment)="[^"]*"/g, "")
  .replace(/<alignment\b[^>]*\/>/, "")
  .replace(/\/>$/, "></xf>")
  .replace("</xf>", '<alignment horizontal="center" vertical="center" wrapText="1"/></xf>')
  .replace("<xf ", '<xf applyFill="1" applyFont="1" applyAlignment="1" ')));

export const employeeXlsxStylesXml = template.stylesXml
  .replace(/<fonts\b[^>]*>[\s\S]*?<\/fonts>/, fonts => fonts.replace(/<color\b[^>]*\/>/g, "").replace(/<name val="[^"]*"\s*\/>/g, '<name val="Poppins"/>'))
  .replace(/<fills\b[^>]*>[\s\S]*?<\/fills>/, '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDAE9F8"/></patternFill></fill></fills>')
  .replace(/<cellXfs\b[^>]*>[\s\S]*?<\/cellXfs>/, `<cellXfs count="${sourceXfs.length + coloredXfs.length}">${bodyXfs.join("")}${coloredXfs.join("")}</cellXfs>`);

export const employeeXlsxHeaderRowsXml = template.headerRowsXml
  .replace(/<c r="([A-Z]+)1"([^>]*)>[\s\S]*?<\/c>/g, (_, column: string, attributes: string) => `<c r="${column}1"${attributes}><is><t xml:space="preserve">${escapeTitle(sectionTitles.get(columnIndex(column)) || "")}</t></is></c>`)
  .replace(/<row r="1" ht="[^"]*"/, '<row r="1" ht="32"')
  .replace(/<row r="2" ht="[^"]*"/, '<row r="2" ht="42"')
  .replace(/Training History Info\s*Training History Info\s*/g, "Training History Info")
  .replace(/<c r="([A-Z]+)(\d+)" s="(\d+)"/g,
    (_, column: string, row: string, sourceStyle: string) => `<c r="${column}${row}" s="${employeeXlsxStyle(sourceStyle, columnIndex(column))}"`);
