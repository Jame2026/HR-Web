import type { WorkBook, WorkSheet } from "./xlsx";
import { createZip, type ZipEntry } from "./xlsx-zip";

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colToLetter(colIndex: number): string {
  let temp = colIndex + 1;
  let letter = "";
  while (temp > 0) {
    const mod = (temp - 1) % 26;
    letter = String.fromCharCode(65 + mod) + letter;
    temp = Math.floor((temp - mod) / 26);
  }
  return letter;
}

function buildCellXml(cellVal: unknown, cellRef: string, styleAttr: string): string {
  if (cellVal instanceof Date && Number.isFinite(cellVal.getTime())) {
    const serial = (cellVal.getTime() - Date.UTC(1899, 11, 30)) / 86400000;
    return `<c r="${cellRef}" s="4" t="n"><v>${serial}</v></c>`;
  }
  if (cellVal === null || cellVal === undefined || cellVal === "") {
    return `<c r="${cellRef}"${styleAttr}/>`;
  } else if (typeof cellVal === "number" && !isNaN(cellVal)) {
    return `<c r="${cellRef}"${styleAttr} t="n"><v>${cellVal}</v></c>`;
  } else if (typeof cellVal === "boolean") {
    return `<c r="${cellRef}"${styleAttr} t="b"><v>${cellVal ? 1 : 0}</v></c>`;
  } else {
    const text = escapeXml(String(cellVal));
    return `<c r="${cellRef}"${styleAttr} t="inlineStr"><is><t>${text}</t></is></c>`;
  }
}

function buildRowXml(rows: WorkSheet["data"], r: number, ws: WorkSheet, cols: NonNullable<WorkSheet["cols"]>): string {
  const row = rows[r] || [];
  const rowIndex = r + 1;
  const isHeader = rowIndex === 1;
  const wrapText = ws['!wrapText'] === true;
  const lineCount = Math.max(1, ...row.map((cell, column) => String(cell ?? '').split('\n')
    .reduce((lines, text) => lines + Math.max(1, Math.ceil(text.length / (cols[column]?.wch || 15))), 0)));
  // Let Excel fit wrapped text using the actual font and word breaks on the user's machine.
  const height = wrapText && !ws["!autoRowHeight"]
    ? ` ht="${Math.min(409, Math.max(isHeader ? 30 : 15, lineCount * 15))}" customHeight="1"`
    : "";
  let rowXml = `<row r="${rowIndex}"${height}>`;

  for (let c = 0; c < row.length; c++) {
    const cellVal = row[c];
    const cellRef = `${colToLetter(c)}${rowIndex}`;
    const styleAttr = wrapText ? ` s="${isHeader ? 3 : 2}"` : isHeader ? ' s="1"' : "";

    rowXml += buildCellXml(cellVal, cellRef, styleAttr);
  }
  rowXml += "</row>";
  return rowXml;
}

function buildSheetXml(ws: WorkSheet): string {
  const rows = ws.data || [];
  let maxCols = 0;
  for (const r of rows) {
    if (r && r.length > maxCols) maxCols = r.length;
  }

  const cols = ws["!cols"] || ws.cols || [];
  let colsXml = "";
  if (cols.length > 0) {
    colsXml = "<cols>" + cols.map((c, i) => {
      const width = c?.wch ? Math.max(c.wch, 8) : 12;
      return `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`;
    }).join("") + "</cols>";
  } else if (maxCols > 0) {
    colsXml = "<cols>" + Array.from({ length: maxCols }, (_, i) =>
      `<col min="${i + 1}" max="${i + 1}" width="15" customWidth="1"/>`
    ).join("") + "</cols>";
  }

  let sheetDataXml = "<sheetData>";
  for (let r = 0; r < rows.length; r++) {
    sheetDataXml += buildRowXml(rows, r, ws, cols);
  }
  sheetDataXml += "</sheetData>";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  ${ws['!freezeRows'] ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${Math.max(1, Math.floor(ws['!freezeRows']))}" topLeftCell="A${Math.max(1, Math.floor(ws['!freezeRows'])) + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : ''}
  ${colsXml}
  ${sheetDataXml}
  ${ws['!autoFilter'] && maxCols && rows.length ? `<autoFilter ref="A1:${colToLetter(maxCols - 1)}${rows.length}"/>` : ''}
</worksheet>`;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>
  <fonts count="2">
    <font><sz val="10"/><name val="Segoe UI"/></font>
    <font><b/><sz val="10"/><color rgb="FF1E293B"/><name val="Segoe UI"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left/><right/><top/><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="5">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
</styleSheet>`;

export function generateXlsxBuffer(wb: WorkBook): Uint8Array {
  const encoder = new TextEncoder();
  const entries: ZipEntry[] = [];
  const sheetNames = wb.SheetNames.length > 0 ? wb.SheetNames : ["Sheet1"];

  // 1. [Content_Types].xml
  let contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`;

  for (let i = 0; i < sheetNames.length; i++) {
    contentTypesXml += `\n  <Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
  }
  contentTypesXml += "\n</Types>";
  entries.push({ path: "[Content_Types].xml", data: encoder.encode(contentTypesXml) });

  // 2. _rels/.rels
  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
  entries.push({ path: "_rels/.rels", data: encoder.encode(relsXml) });

  // 3. xl/workbook.xml
  let sheetsXml = "<sheets>";
  for (let i = 0; i < sheetNames.length; i++) {
    const sName = escapeXml(sheetNames[i].replace(/[\[\]:*?/\\]/g, "").slice(0, 31) || `Sheet${i + 1}`);
    sheetsXml += `<sheet name="${sName}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`;
  }
  sheetsXml += "</sheets>";

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  ${sheetsXml}
</workbook>`;
  entries.push({ path: "xl/workbook.xml", data: encoder.encode(workbookXml) });

  // 4. xl/_rels/workbook.xml.rels
  let wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`;
  for (let i = 0; i < sheetNames.length; i++) {
    wbRelsXml += `\n  <Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`;
  }
  wbRelsXml += `\n  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
  entries.push({ path: "xl/_rels/workbook.xml.rels", data: encoder.encode(wbRelsXml) });

  // 5. xl/styles.xml
  entries.push({ path: "xl/styles.xml", data: encoder.encode(STYLES_XML) });

  // 6. xl/worksheets/sheetN.xml
  for (let i = 0; i < sheetNames.length; i++) {
    const sName = sheetNames[i];
    const ws = wb.Sheets[sName] || { data: [] };
    const sheetXml = buildSheetXml(ws);
    entries.push({ path: `xl/worksheets/sheet${i + 1}.xml`, data: encoder.encode(sheetXml) });
  }

  return createZip(entries);
}

export function downloadXlsx(wb: WorkBook, filename = "export.xlsx"): void {
  const bytes = generateXlsxBuffer(wb);
  const blob = new Blob([bytes as any], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

